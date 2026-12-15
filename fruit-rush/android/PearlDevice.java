package com.haruna.fruitrush;

import android.app.Activity;
import android.content.Context;
import android.hardware.*;
import android.net.nsd.*;
import android.os.SystemClock;
import android.view.*;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.util.ArrayDeque;

/** Foreground-only tilt sampling, refresh-rate preference and opt-in LAN discovery. */
final class PearlDevice implements SensorEventListener {
    interface Callback { void signal(String name,String value); }
    private final Activity activity;
    private final Callback callback;
    private final SensorManager sensors;
    private final Sensor gravity;
    private final NsdManager nsd;
    private static final String TYPE="_fruitrush._tcp.";
    private boolean listening,requested,active,resolving;
    private int cap;
    private long last;
    private float smoothX,smoothY;
    private NsdManager.DiscoveryListener search;
    private NsdManager.RegistrationListener service;
    private final ArrayDeque<NsdServiceInfo> queue=new ArrayDeque<>();
    PearlDevice(Activity activity,Callback callback){
        this.activity=activity;
        this.callback=callback;
        sensors=(SensorManager)activity.getSystemService(Context.SENSOR_SERVICE);
        Sensor g=sensors==null?null:sensors.getDefaultSensor(Sensor.TYPE_GRAVITY);
        gravity=g!=null?g:sensors==null?null:sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        nsd=(NsdManager)activity.getSystemService(Context.NSD_SERVICE);
    }
    void foreground(boolean on){
        active=on;
        if(!on)discover(false);
        update();
    }
    void set(boolean tilt,int hz){
        requested=tilt;
        cap=hz==120||hz==90?hz:0;
        update();
    }
    private void update(){
        if(listening&&(!requested||!active)){
            sensors.unregisterListener(this);
            listening=false;
        }
        if(active&&requested&&!listening&&gravity!=null){
            listening=sensors.registerListener(this,gravity,40000);
        }
        if(!active||activity.isDestroyed())return;
        Window w=activity.getWindow();
        Display d=activity.getWindowManager().getDefaultDisplay();
        Display.Mode current=d.getMode(),best=null;
        if(cap>0)for(Display.Mode m:d.getSupportedModes()){
            if(m.getPhysicalWidth()!=current.getPhysicalWidth()||m.getPhysicalHeight()!=current.getPhysicalHeight()||
               m.getRefreshRate()>cap+.5f||m.getRefreshRate()<59f)continue;
            if(best==null||m.getRefreshRate()>best.getRefreshRate())best=m;
        }
        WindowManager.LayoutParams p=w.getAttributes();
        // Leave the display alone if the OS has already selected the best
        // native mode, including devices with a single 60 Hz configuration.
        int target=best==null || (best.getModeId()==current.getModeId() && p.preferredDisplayModeId==0)
                ? 0 : best.getModeId();
        if(p.preferredDisplayModeId!=target){
            p.preferredDisplayModeId=target;w.setAttributes(p);
        }
        callback.signal("pearlHardware",(best==null?"System display":"Requested "+Math.round(best.getRefreshRate())+" Hz")+
            " · Current "+Math.round(d.getRefreshRate())+" Hz · "+(gravity==null?"No tilt sensor":listening?"Tilt on":"Tilt off"));
    }
    public void onAccuracyChanged(Sensor s,int accuracy){}
    public void onSensorChanged(SensorEvent e){
        long now=SystemClock.elapsedRealtime();
        if(!listening||!active||now-last<36)return;
        last=now;
        float x=e.values[0],y=e.values[1];
        int r=activity.getWindowManager().getDefaultDisplay().getRotation();
        if(r==Surface.ROTATION_90){float v=x;x=-y;y=v;}
        else if(r==Surface.ROTATION_270){float v=x;x=y;y=-v;}
        else if(r==Surface.ROTATION_180){x=-x;y=-y;}
        smoothX=.77f*smoothX+.23f*x;smoothY=.77f*smoothY+.23f*y;
        callback.signal("pearlLight",Math.round(smoothX*9)+","+Math.round(smoothY*8));
    }
    void announce(int port){
        if(nsd==null)return;
        if(service!=null){
            try{nsd.unregisterService(service);}catch(RuntimeException ignored){}
            service=null;
        }
        if(port<1024||port>65535||activity.isDestroyed())return;
        NsdServiceInfo info=new NsdServiceInfo();
        info.setServiceName("Fruit Rush "+port);
        info.setServiceType(TYPE);
        info.setPort(port);
        service=new NsdManager.RegistrationListener(){
            public void onServiceRegistered(NsdServiceInfo info){}
            public void onRegistrationFailed(NsdServiceInfo info,int error){}
            public void onServiceUnregistered(NsdServiceInfo info){}
            public void onUnregistrationFailed(NsdServiceInfo info,int error){}
        };
        try{nsd.registerService(info,NsdManager.PROTOCOL_DNS_SD,service);}
        catch(RuntimeException ignored){service=null;}
    }
    private void drain(NsdManager.DiscoveryListener session){
        if(resolving||session!=search||queue.isEmpty())return;
        NsdServiceInfo item=queue.removeFirst();resolving=true;
        try{
            nsd.resolveService(item,new NsdManager.ResolveListener(){
                private void next(NsdServiceInfo value){
                    activity.runOnUiThread(()->{
                        if(session!=search)return;
                        resolving=false;
                        if(value!=null){
                            InetAddress a=value.getHost();
                            if(a instanceof Inet4Address&&a.isSiteLocalAddress())
                                callback.signal("pearlFound",a.getHostAddress()+":"+value.getPort());
                        }
                        drain(session);
                    });
                }
                public void onResolveFailed(NsdServiceInfo info,int error){next(null);}
                public void onServiceResolved(NsdServiceInfo info){next(info);}
            });
        }catch(RuntimeException ignored){resolving=false;drain(session);}
    }
    void discover(boolean on){
        if(search!=null){
            try{nsd.stopServiceDiscovery(search);}catch(RuntimeException ignored){}
            search=null;
        }
        queue.clear();resolving=false;
        if(!on)return;
        if(nsd==null||!active){callback.signal("pearlFound","error");return;}
        search=new NsdManager.DiscoveryListener(){
            public void onDiscoveryStarted(String type){}
            public void onDiscoveryStopped(String type){}
            public void onServiceLost(NsdServiceInfo info){}
            public void onStopDiscoveryFailed(String type,int code){}
            public void onStartDiscoveryFailed(String type,int code){
                activity.runOnUiThread(()->{if(search==this){search=null;callback.signal("pearlFound","error");}});
            }
            public void onServiceFound(NsdServiceInfo info){
                activity.runOnUiThread(()->{
                    if(this!=search||queue.size()>=12||!info.getServiceName().startsWith("Fruit Rush "))return;
                    queue.addLast(info);drain(this);
                });
            }
        };
        try{nsd.discoverServices(TYPE,NsdManager.PROTOCOL_DNS_SD,search);}
        catch(RuntimeException e){search=null;callback.signal("pearlFound","error");}
    }
    void release(){foreground(false);announce(0);}
}
