package br.app.vibelab.paulooliveira;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
 @Override protected void onCreate(android.os.Bundle state){registerPlugin(Musica.class);super.onCreate(state);}
}
