import { Capacitor } from '@capacitor/core';
import { supabaseConfigured } from './supabase';

/** True in the Android app when Supabase keys are present: the member features (friendly stats, admin) exist only here. */
export const appMode = Capacitor.isNativePlatform() && supabaseConfigured;
