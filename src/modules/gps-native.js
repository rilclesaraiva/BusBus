// BusBus Experimental Modular (B.E.M.) — módulo "gps-native.js"
// Copyright (C) 2026 rilclesaraiva — licenciado sob GNU GPLv3.
// Texto completo: https://github.com/rilclesaraiva/BusBus/blob/main/LICENSE
//
// Ponte com o plugin Android próprio (GpsStatePlugin.java). Fica num módulo à
// parte porque o plugin só pode ser registrado uma vez e é usado por gps.js
// (posições) e gps-state.js (liga/desliga do GPS).

import { Capacitor, registerPlugin } from "@capacitor/core";

export const GpsState = registerPlugin("GpsState");
export const isNative = () => { try{ return Capacitor.isNativePlatform(); }catch(e){ return false; } };
