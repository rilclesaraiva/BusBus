package com.busbus.app;

import android.Manifest;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Looper;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import androidx.core.location.LocationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Localização nativa do aparelho, sem depender do WebView (que travava quando o
 * app abria com o GPS desligado). Usa só o LocationManager do Android: GPS e
 * rede (Wi-Fi/rede móvel), sem Google Play Services e sem IP. O registro das
 * atualizações continua valendo quando a pessoa liga/desliga a "Localização":
 * o Android volta a entregar posições sozinho. Também avisa na hora quando a
 * chave "Localização" liga/desliga e abre as configurações pra pessoa ligar.
 * A posição só vai pro JavaScript do próprio app; nada sai do aparelho aqui.
 */
@CapacitorPlugin(
    name = "GpsState",
    permissions = {
        @Permission(strings = { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }, alias = "location")
    }
)
public class GpsStatePlugin extends Plugin {
    private BroadcastReceiver receiver;
    private boolean watching = false;
    private boolean wanted = false;

    private final LocationListener listener = new LocationListener() {
        @Override
        public void onLocationChanged(Location l) {
            JSObject d = new JSObject();
            d.put("lat", l.getLatitude());
            d.put("lng", l.getLongitude());
            d.put("accuracy", l.getAccuracy());
            d.put("provider", l.getProvider());
            notifyListeners("position", d);
        }

        // exigidos em Androids antes do 11 (nas versões novas têm implementação padrão)
        @Override
        public void onStatusChanged(String provider, int status, Bundle extras) {}

        @Override
        public void onProviderEnabled(String provider) {}

        @Override
        public void onProviderDisabled(String provider) {}
    };

    private boolean hasFine() {
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean hasCoarse() {
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean enabled() {
        LocationManager lm = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
        return lm != null && LocationManagerCompat.isLocationEnabled(lm);
    }

    @Override
    public void load() {
        receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                boolean on = enabled();
                // Localização acabou de ligar: refaz o registro das atualizações. Em alguns
                // aparelhos o pedido feito com a localização desligada não volta a entregar
                // posições sozinho; registrar de novo é o que garante a posição.
                if (on && wanted) {
                    stopUpdates();
                    registerUpdates();
                }
                JSObject data = new JSObject();
                data.put("enabled", on);
                notifyListeners("gpsChanged", data);
            }
        };
        ContextCompat.registerReceiver(
            getContext(),
            receiver,
            new IntentFilter(LocationManager.PROVIDERS_CHANGED_ACTION),
            ContextCompat.RECEIVER_NOT_EXPORTED
        );
    }

    @Override
    protected void handleOnDestroy() {
        stopUpdates();
        if (receiver != null) {
            try {
                getContext().unregisterReceiver(receiver);
            } catch (IllegalArgumentException ignored) {}
            receiver = null;
        }
    }

    private JSObject granted() {
        JSObject r = new JSObject();
        r.put("granted", hasFine() || hasCoarse());
        return r;
    }

    @PluginMethod
    public void checkLocationPermission(PluginCall call) {
        call.resolve(granted());
    }

    @PluginMethod
    public void requestLocationPermission(PluginCall call) {
        if (hasFine() || hasCoarse()) {
            call.resolve(granted());
            return;
        }
        requestPermissionForAlias("location", call, "locationPermsCallback");
    }

    @PermissionCallback
    private void locationPermsCallback(PluginCall call) {
        call.resolve(granted());
    }

    /** Começa a receber posições (GPS e rede). Idempotente; continua valendo com a localização desligada. */
    @PluginMethod
    public void startWatch(PluginCall call) {
        if (!hasFine() && !hasCoarse()) {
            call.reject("permission");
            return;
        }
        wanted = true;
        if (!registerUpdates()) {
            call.reject("permission");
            return;
        }
        call.resolve();
    }

    private boolean registerUpdates() {
        if (watching) return true;
        LocationManager lm = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
        try {
            if (hasFine() && lm.getAllProviders().contains(LocationManager.GPS_PROVIDER)) {
                lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000L, 0f, listener, Looper.getMainLooper());
            }
            if (lm.getAllProviders().contains(LocationManager.NETWORK_PROVIDER)) {
                lm.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 2000L, 0f, listener, Looper.getMainLooper());
            }
            watching = true;
            return true;
        } catch (SecurityException e) {
            return false;
        }
    }

    // Com o app em segundo plano o GPS fica desligado (economia de bateria); volta ao reabrir.
    @Override
    protected void handleOnPause() {
        stopUpdates();
    }

    @Override
    protected void handleOnResume() {
        if (wanted) registerUpdates();
    }

    /** Descarta o registro atual e registra de novo (usado quando a Localização liga). */
    @PluginMethod
    public void restartWatch(PluginCall call) {
        if (!hasFine() && !hasCoarse()) {
            call.reject("permission");
            return;
        }
        wanted = true;
        stopUpdates();
        if (!registerUpdates()) {
            call.reject("permission");
            return;
        }
        call.resolve();
    }

    @PluginMethod
    public void stopWatch(PluginCall call) {
        wanted = false;
        stopUpdates();
        call.resolve();
    }

    private void stopUpdates() {
        if (!watching) return;
        LocationManager lm = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
        try {
            lm.removeUpdates(listener);
        } catch (SecurityException ignored) {}
        watching = false;
    }

    @PluginMethod
    public void isEnabled(PluginCall call) {
        JSObject r = new JSObject();
        r.put("enabled", enabled());
        call.resolve(r);
    }

    @PluginMethod
    public void openLocationSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }
}
