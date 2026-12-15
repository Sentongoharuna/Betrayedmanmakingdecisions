package com.haruna.fruitrush;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.*;
import android.util.Base64;
import java.io.Closeable;
import java.io.File;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.ArrayDeque;

/** Encodes an edited sequence from local board frames, with an optional generated score. */
final class OrchardMontage implements Closeable {
    private static final int SAMPLE=24000;
    private final int rate;
    private final int width,height,maximum;
    private final int[] pixels;
    private final ArrayDeque<Sample> music=new ArrayDeque<>();
    private MediaCodec video;
    private MediaMuxer mux;
    private int track=-1, audioTrack=-1, frames;
    private boolean started;
    private static final class Sample {
        final ByteBuffer data;
        final MediaCodec.BufferInfo info=new MediaCodec.BufferInfo();
        Sample(ByteBuffer buffer,MediaCodec.BufferInfo b){
            byte[] bytes=new byte[b.size];
            buffer.position(b.offset);buffer.limit(b.offset+b.size);buffer.get(bytes);
            data=ByteBuffer.wrap(bytes);
            info.set(0,b.size,Math.max(0,b.presentationTimeUs),b.flags);
        }
    }
    OrchardMontage(File output,int width,int height,int count,String song) throws IOException {
        this(output,width,height,count,song,false,"");
    }
    static boolean can60(int w,int h){
        try{
            MediaCodecInfo[] codecs=new MediaCodecList(MediaCodecList.REGULAR_CODECS).getCodecInfos();
            for(MediaCodecInfo info:codecs)if(info.isEncoder()){
                for(String type:info.getSupportedTypes())if(type.equalsIgnoreCase("video/avc")){
                    return info.getCapabilitiesForType(type).getVideoCapabilities().areSizeAndRateSupported(w,h,60.0);
                }
            }
        }catch(RuntimeException ignored){}
        return false;
    }
    OrchardMontage(File output,int width,int height,int count,String song,boolean fast,String voice) throws IOException{
        boolean full=(width==1920&&height==1080)||(width==1080&&(height==1920||height==1080));
        if(fast&&(!full||!can60(width,height)))throw new IOException("60 fps unavailable");
        rate=fast?60:full?24:12;
        if(voice==null||voice.length()>1280000)throw new IOException("Voice too long");
        byte[] speech=Base64.decode(voice,Base64.NO_WRAP);
        if((!full&&((width!=512&&width!=768)||(height!=512&&height!=768)))||count<2||count>20*rate)throw new IOException();
        this.width=width;this.height=height;maximum=count;pixels=new int[width*height];
        try{
            mux=new MediaMuxer(output.getAbsolutePath(),MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
            boolean music="lake".equals(song)||"sun".equals(song);
            if(music||speech.length>0)sound("lake".equals(song),music,speech);
            MediaFormat format=MediaFormat.createVideoFormat("video/avc",width,height);
            format.setInteger(MediaFormat.KEY_COLOR_FORMAT,MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible);
            format.setInteger(MediaFormat.KEY_BIT_RATE,fast?11200000:full?6600000:1100000);
            format.setInteger(MediaFormat.KEY_FRAME_RATE,rate);
            format.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL,1);
            video=MediaCodec.createEncoderByType("video/avc");
            video.configure(format,null,null,MediaCodec.CONFIGURE_FLAG_ENCODE);
            video.start();
        }catch(IOException|RuntimeException e){close();throw e;}
    }
    private void sound(boolean lake,boolean backing,byte[] speech) throws IOException{
        MediaCodec codec=MediaCodec.createEncoderByType("audio/mp4a-latm");
        try{
            MediaFormat format=MediaFormat.createAudioFormat("audio/mp4a-latm",SAMPLE,1);
            format.setInteger(MediaFormat.KEY_AAC_PROFILE,MediaCodecInfo.CodecProfileLevel.AACObjectLC);
            format.setInteger(MediaFormat.KEY_BIT_RATE,64000);
            codec.configure(format,null,null,MediaCodec.CONFIGURE_FLAG_ENCODE);codec.start();
            int end=maximum*SAMPLE/rate,at=0, step=lake?7800:5800;
            double[] notes=lake?new double[]{294,440,494,587,659,587,440,370}:new double[]{392,494,587,784,659,523,587,494};
            boolean eof=false;
            MediaCodec.BufferInfo info=new MediaCodec.BufferInfo();
            long deadline=System.nanoTime()+9000000000L;
            while(System.nanoTime()<deadline){
                if(!eof){
                    int slot=codec.dequeueInputBuffer(2000);
                    if(slot>=0){
                        ByteBuffer in=codec.getInputBuffer(slot);in.clear();in.order(ByteOrder.LITTLE_ENDIAN);
                        int len=Math.min(end-at,Math.min(1024,in.remaining()/2));
                        for(int i=0;i<len;i++){
                            int p=at+i, index=(p/step)%notes.length;
                            double t=(p%step)/(double)SAMPLE, a=t*notes[index]*Math.PI*2;
                            double gain=Math.min(1,t*100)*Math.exp(-11*t)*Math.min(1,(end-p)/2400.);
                            int j=2*p;
                            int spoken=j+1<speech.length?(short)((speech[j]&255)|(speech[j+1]<<8)):0;
                            double melody=backing?(Math.sin(a)+.29*Math.sin(1.5*a))*gain*(j<speech.length?3300:9100):0;
                            in.putShort((short)Math.max(-32767,Math.min(32767,spoken+melody)));
                        }
                        eof=len==0;
                        codec.queueInputBuffer(slot,0,len*2,at*1000000L/SAMPLE,eof?MediaCodec.BUFFER_FLAG_END_OF_STREAM:0);at+=len;
                    }
                }
                int out=codec.dequeueOutputBuffer(info,eof?10000:0);
                if(out==MediaCodec.INFO_OUTPUT_FORMAT_CHANGED)audioTrack=mux.addTrack(codec.getOutputFormat());
                if(out>=0){
                    if(info.size>0&&(info.flags&MediaCodec.BUFFER_FLAG_CODEC_CONFIG)==0 && info.presentationTimeUs>=0)
                        music.add(new Sample(codec.getOutputBuffer(out),info));
                    codec.releaseOutputBuffer(out,false);
                    if((info.flags&MediaCodec.BUFFER_FLAG_END_OF_STREAM)!=0&&audioTrack>=0&&!music.isEmpty())return;
                }
            }
            throw new IOException("Audio time limit");
        }finally{codec.release();}
    }
    private void audioUntil(long timestamp){
        while(!music.isEmpty()&&music.peek().info.presentationTimeUs<=timestamp){
            Sample s=music.remove();mux.writeSampleData(audioTrack,s.data,s.info);
        }
    }
    private void drain(boolean finish) throws IOException{
        long deadline=System.nanoTime()+5000000000L;
        MediaCodec.BufferInfo info=new MediaCodec.BufferInfo();
        while(System.nanoTime()<deadline){
            int slot=video.dequeueOutputBuffer(info,finish?20000:0);
            if(slot==MediaCodec.INFO_TRY_AGAIN_LATER&&!finish)return;
            if(slot==MediaCodec.INFO_OUTPUT_FORMAT_CHANGED){
                track=mux.addTrack(video.getOutputFormat());mux.start();started=true;
            }else if(slot>=0){
                if(info.size>0&&(info.flags&MediaCodec.BUFFER_FLAG_CODEC_CONFIG)==0){
                    audioUntil(info.presentationTimeUs);
                    mux.writeSampleData(track,video.getOutputBuffer(slot),info);
                }
                video.releaseOutputBuffer(slot,false);
                if((info.flags&MediaCodec.BUFFER_FLAG_END_OF_STREAM)!=0)return;
            }
        }
        throw new IOException("Video time limit");
    }
    private int input() throws IOException {
        for(int i=0;i<100;i++){
            drain(false);int slot=video.dequeueInputBuffer(25000);
            if(slot>=0)return slot;
        }
        throw new IOException("Encoder busy");
    }
    private static byte clamp(int n){return (byte)Math.max(0,Math.min(255,n));}
    void append(String jpeg) throws IOException{
        if(frames>=maximum||jpeg==null||jpeg.length()>2600000)throw new IOException();
        byte[] bytes=Base64.decode(jpeg,Base64.NO_WRAP);
        Bitmap bmp=BitmapFactory.decodeByteArray(bytes,0,bytes.length);
        if(bmp==null||bmp.getWidth()!=width||bmp.getHeight()!=height)throw new IOException();
        bmp.getPixels(pixels,0,width,0,0,width,height);bmp.recycle();
        int slot=input();
        Image img=video.getInputImage(slot);
        if(img==null)throw new IOException("No video planes");
        Image.Plane[] plane=img.getPlanes();
        for(int c=0;c<3;c++){
            int step=c==0?1:2,rs=plane[c].getRowStride(),ps=plane[c].getPixelStride();
            ByteBuffer buffer=plane[c].getBuffer();
            for(int y=0;y<height;y+=step){
                int offset=y/step*rs;
                for(int x=0;x<width;x+=step){
                    int rgb=pixels[y*width+x],r=(rgb>>16)&255,g=(rgb>>8)&255,b=rgb&255;
                    int value=c==0?16+((66*r+129*g+25*b+128)>>8):c==1?128+((-38*r-74*g+112*b+128)>>8):128+((112*r-94*g-18*b+128)>>8);
                    buffer.put(offset,clamp(value));offset+=ps;
                }
            }
        }
        video.queueInputBuffer(slot,0,width*height*3/2,frames*1000000L/rate,0);frames++;
    }
    void finish() throws IOException{
        if(frames!=maximum)throw new IOException();
        int slot=input();video.queueInputBuffer(slot,0,0,frames*1000000L/rate,MediaCodec.BUFFER_FLAG_END_OF_STREAM);
        drain(true);audioUntil(Long.MAX_VALUE);
        mux.stop();started=false;
    }
    public void close(){
        if(video!=null){try{video.release();}catch(RuntimeException ignored){}video=null;}
        if(mux!=null){try{if(started)mux.stop();}catch(RuntimeException ignored){}
            try{mux.release();}catch(RuntimeException ignored){}mux=null;}
    }
}
