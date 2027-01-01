import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const proxy = {
	"/api": `http://127.0.0.1:${process.env.MAVERO_API_PORT || 8000}`,
};

export default defineConfig({
	plugins: [react()],
	server: { proxy, fs: { allow: [".."] } },
	preview: { proxy },
	build: {
		chunkSizeWarningLimit: 900,
		rollupOptions: {
			output: {
				// React ayrı parçada kalmazsa 3D kitaplığı her sayfaya iner
				manualChunks: (id) =>
					/node_modules[\\/](react|react-dom|scheduler|react-router|@tanstack|use-sync-external-store)[\\/]/.test(id) || id.includes("vite/")
						? "react"
						: /node_modules[\\/](three|@react-three|three-stdlib|camera-controls)/.test(id)
							? "three"
							: undefined,
			},
		},
	},
});
