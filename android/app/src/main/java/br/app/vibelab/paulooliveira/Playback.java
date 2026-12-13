package br.app.vibelab.paulooliveira;
import androidx.media3.common.*;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.session.*;

public class Playback extends MediaSessionService {
 private MediaSession session;
 @Override public void onCreate(){
  super.onCreate();
  ExoPlayer player=new ExoPlayer.Builder(this).setAudioAttributes(AudioAttributes.DEFAULT,true)
   .setHandleAudioBecomingNoisy(true).build();
  session=new MediaSession.Builder(this,player).build();
 }
 @Override public MediaSession onGetSession(MediaSession.ControllerInfo controller){return session;}
 @Override public void onDestroy(){
  if(session!=null){session.getPlayer().release();session.release();}
  super.onDestroy();
 }
}
