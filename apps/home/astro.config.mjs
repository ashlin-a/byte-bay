// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlightOpenAPI, { openAPISidebarGroups } from 'starlight-openapi';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
	vite: {
		plugins: [/** @type {any} */ (tailwindcss())],
	},
	integrations: [
		starlight({
			title: 'ByteBay Docs',
			plugins: [
				starlightOpenAPI([
					{
						base: 'api',
						label: 'ByteBay API',
						schema: './src/assets/openapi.yaml',
					},
				]),
			],
			sidebar: [
				{
					label: 'Guides',
					items: [{ autogenerate: { directory: 'guides' } }],
				},
				...openAPISidebarGroups,
			],
		}),
	],
});
