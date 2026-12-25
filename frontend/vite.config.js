import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Tarayıcı yalnızca 5173'ü görür; API isteklerini Vite arka planda 3000'e taşır.
// Böylece geliştirmede de yayındaki gibi tek adres olur ve CORS'a gerek kalmaz.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": "http://localhost:3000",
      "/ws": { target: "ws://localhost:3000", ws: true },
    },
  },
});
