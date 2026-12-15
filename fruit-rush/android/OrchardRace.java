package com.haruna.fruitrush;
import java.io.*;
import java.net.*;
import java.util.Enumeration;
import java.security.SecureRandom;
import java.util.concurrent.*;

/** A private Wi-Fi race has one host, one guest, and no discovery traffic. */
final class OrchardRace implements Closeable {
    interface Listener { void event(String data); }
    private final Listener listener;
    private volatile ServerSocket server;
    private volatile Socket socket;
    private volatile DataOutputStream sender;
    private volatile boolean closed;
    private final ExecutorService sends=Executors.newSingleThreadExecutor();
    OrchardRace(Listener listener) { this.listener=listener; }
    private void emit(String s){if(!closed)listener.event(s);}
    private static InetAddress local() throws IOException {
        Enumeration<NetworkInterface> nets=NetworkInterface.getNetworkInterfaces();
        InetAddress fallback=null;
        while(nets!=null && nets.hasMoreElements()){
            NetworkInterface net=nets.nextElement();
            if(!net.isUp()||net.isLoopback())continue;
            Enumeration<InetAddress> addresses=net.getInetAddresses();
            while(addresses.hasMoreElements()){
                InetAddress address=addresses.nextElement();
                if(!(address instanceof Inet4Address)||!address.isSiteLocalAddress())continue;
                String name=net.getName();
                if(name.startsWith("wlan")||name.startsWith("ap")||name.startsWith("swlan"))return address;
                if(!name.startsWith("rmnet")&&!name.startsWith("tun"))fallback=address;
            }
        }
        if(fallback==null)throw new IOException("Wi-Fi unavailable");
        return fallback;
    }
    void open(String room) {
        new Thread(()->{
            try {
                String pin;
                if(room.isEmpty()){
                    InetAddress host=local();
                    pin=String.valueOf(100000+new SecureRandom().nextInt(900000));
                    server=new ServerSocket(0,1,host);
                    if(closed)return;
                    server.setSoTimeout(150000);
                    emit("room:"+host.getHostAddress()+":"+server.getLocalPort()+"#"+pin);
                    socket=server.accept();
                    server.close();
                    if(!socket.getInetAddress().isSiteLocalAddress())throw new IOException();
                }else{
                    if(!room.matches("[0-9]{1,3}(\\.[0-9]{1,3}){3}:[0-9]{4,5}#[0-9]{6}"))throw new IOException();
                    String[] parts=room.split("[:#]");
                    InetAddress host=InetAddress.getByName(parts[0]);
                    int port=Integer.parseInt(parts[1]);
                    if(!host.isSiteLocalAddress()||port<1024||port>65535)throw new IOException();
                    pin=parts[2];
                    socket=new Socket();
                    socket.connect(new InetSocketAddress(host,port),6500);
                }
                if(closed)return;
                socket.setTcpNoDelay(true);
                socket.setSoTimeout(8000);
                DataInputStream in=new DataInputStream(new BufferedInputStream(socket.getInputStream()));
                DataOutputStream out=new DataOutputStream(socket.getOutputStream());
                if(room.isEmpty()){
                    if(!("FR22:"+pin).equals(in.readUTF()))throw new IOException();
                    out.writeUTF("FR22:ready");out.flush();
                }else{
                    out.writeUTF("FR22:"+pin);out.flush();
                    if(!"FR22:ready".equals(in.readUTF()))throw new IOException();
                }
                socket.setSoTimeout(600000);
                sender=out;
                emit("paired");
                long window=0;int messages=0;
                while(!closed){
                    String message=in.readUTF();
                    long now=System.nanoTime();
                    if(now-window>1000000000L){window=now;messages=0;}
                    if(++messages>18||message.length()>2500)throw new IOException();
                    emit("packet:"+message);
                }
            } catch(IOException|RuntimeException error){emit("closed");}
            finally{close();}
        },"Fruit-Race").start();
    }
    void send(String message){
        if(closed||message==null||sender==null||message.length()>2500)return;
        try{sends.execute(()->{
            try{sender.writeUTF(message);sender.flush();}catch(IOException e){emit("closed");close();}
        });}catch(RejectedExecutionException ignored){}
    }
    public void close(){
        closed=true;
        sends.shutdownNow();
        try{if(server!=null)server.close();}catch(IOException ignored){}
        try{if(socket!=null)socket.close();}catch(IOException ignored){}
    }
}
