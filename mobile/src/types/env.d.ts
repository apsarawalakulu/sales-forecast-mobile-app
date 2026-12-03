/// <reference types="expo/types" />

// Expo only inlines EXPO_PUBLIC_* variables that are referenced literally.
declare const process: {
  env: {
    EXPO_PUBLIC_API_URL?: string;
    NODE_ENV?: string;
  };
};
