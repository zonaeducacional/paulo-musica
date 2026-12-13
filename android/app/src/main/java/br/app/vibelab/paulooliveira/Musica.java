package br.app.vibelab.paulooliveira;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.content.ComponentName;
import android.net.Uri;
import androidx.media3.common.*;
import androidx.media3.session.*;
import androidx.core.content.ContextCompat;
import com.google.common.util.concurrent.ListenableFuture;
import java.io.*;
import java.util.*;
import org.json.*;

@CapacitorPlugin(name="Musica")
public class Musica extends Plugin{
 private ListenableFuture<MediaController> future;
 @Override public void load(){
  SessionToken token=new SessionToken(getContext(),new ComponentName(getContext(),Playback.class));
  future=new MediaController.Builder(getContext(),token).buildAsync();
 }
 private File local(String id){
  if(!id.matches("[a-z0-9-]+"))throw new IllegalArgumentException();
  return new File(getContext().getFilesDir(),id+".mp3");
 }
 private Uri uri(String source){
  Uri u=Uri.parse(source);
  if("localhost".equals(u.getHost()))return Uri.parse("asset:///public"+u.getPath());
  if(!"https".equals(u.getScheme()))throw new IllegalArgumentException();
  return u;
 }
 @PluginMethod public void command(PluginCall call){
  String op=call.getString("op","");
  if(op.equals("save")||op.equals("remove")){
   try{
    File file=local(call.getString("id"));
    if(op.equals("save")){
     File temp=new File(file+".tmp");
     try(FileOutputStream out=new FileOutputStream(temp)){
      out.write(android.util.Base64.decode(call.getString("data"),0));
     }
     if(!temp.renameTo(file))throw new IOException();
     getContext().getSharedPreferences("downloads",0).edit().putString(call.getString("id"),call.getString("digest")).apply();
    }else if(file.exists()&&!file.delete())throw new IOException();
    call.resolve();
   }catch(Exception e){call.reject("Falha no armazenamento",e);}
   return;
  }
  future.addListener(()->{
   try{
    MediaController p=future.get();
    long time=Math.round(call.getDouble("time",0.0)*1000);
    switch(op){
     case "load":case "prepare":case "sync":
      boolean play=op.equals("load")||(op.equals("sync")&&p.getPlayWhenReady());
      List<MediaItem> list=new ArrayList<>();
      int idx=0;JSArray items=call.getArray("items");
      for(int i=0;i<items.length();i++){
       JSONObject x=items.getJSONObject(i);String id=x.getString("id");
       if(id.equals(call.getString("id")))idx=i;
       MediaMetadata.Builder meta=new MediaMetadata.Builder().setArtist(x.getString("artist")).setTitle(x.getString("title"));
       if(!x.getString("art").isEmpty())meta.setArtworkUri(uri(x.getString("art")));
       File f=local(id);
       list.add(new MediaItem.Builder().setMediaId(id).setMediaMetadata(meta.build())
        .setUri(f.exists()&&(x.optBoolean("offline")||x.getString("digest").equals(getContext().getSharedPreferences("downloads",0).getString(id,"")))?Uri.fromFile(f):uri(x.getString("uri"))).build());
      }
      p.setMediaItems(list,idx,time);
      p.setRepeatMode(new int[]{Player.REPEAT_MODE_OFF,Player.REPEAT_MODE_ALL,Player.REPEAT_MODE_ONE}[call.getInt("repeat",0)]);
      p.prepare();p.setPlayWhenReady(play);break;
     case "repeat":p.setRepeatMode(new int[]{0,2,1}[call.getInt("repeat",0)]);break;
     case "play":if(p.getPlaybackState()==Player.STATE_ENDED)p.seekTo(0,0);p.prepare();p.play();break;
     case "clear":p.stop();p.clearMediaItems();break;
     case "pause":p.pause();break;
     case "seek":p.seekTo(time);break;
    }
    JSObject result=new JSObject();
    if(p.getCurrentMediaItem()!=null)result.put("id",p.getCurrentMediaItem().mediaId);
    result.put("time",p.getCurrentPosition()/1000.0);result.put("playing",p.isPlaying());
    if(p.getPlayerError()!=null)result.put("error","Mídia indisponível. Confira a conexão.");
    call.resolve(result);
   }catch(Exception e){call.reject("Falha no player",e);}
  },ContextCompat.getMainExecutor(getContext()));
 }
 @Override protected void handleOnDestroy(){MediaController.releaseFuture(future);}
}
