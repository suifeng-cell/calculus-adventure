import { defineConfig } from 'vite';

export default defineConfig({
  // 相对路径：打包后既能放 GitHub Pages 的子目录，也能直接双击本地文件预览
  base: './',
  server: {
    host: true, // 监听 0.0.0.0，手机在同一 Wi-Fi 下可用局域网 IP 访问
    port: 5173,
    strictPort: false,
  },
  preview: {
    host: true,
    port: 4173,
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
});
