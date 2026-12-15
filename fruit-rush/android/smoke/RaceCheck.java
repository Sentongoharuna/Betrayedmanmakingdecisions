package com.haruna.fruitrush;
import java.util.concurrent.*;
/** Runs two independent instances on the runner's private interface. */
final class RaceCheck{
    public static void main(String[] args) throws Exception{
        BlockingQueue<String> host=new LinkedBlockingQueue<>(),guest=new LinkedBlockingQueue<>();
        try(OrchardRace a=new OrchardRace(host::offer);OrchardRace b=new OrchardRace(guest::offer)){
            a.open("");
            String room=host.poll(10,TimeUnit.SECONDS);
            if(room==null||!room.startsWith("room:"))throw new AssertionError("Host unavailable");
            b.open(room.substring(5));
            if(!"paired".equals(host.poll(10,TimeUnit.SECONDS))||!"paired".equals(guest.poll(10,TimeUnit.SECONDS)))throw new AssertionError("Pair failed");
            a.send("offer");
            if(!"packet:offer".equals(guest.poll(10,TimeUnit.SECONDS)))throw new AssertionError("Offer failed");
            b.send("finish");
            if(!"packet:finish".equals(host.poll(10,TimeUnit.SECONDS)))throw new AssertionError("Finish failed");
            System.out.println("Verified race host, join, room code and bidirectional delivery.");
        }
    }
}
