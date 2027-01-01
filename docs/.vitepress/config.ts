import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'automas',
  description: 'Tree-shakable TypeScript client for the Automas (Bangladesh) SMS API',
  base: '/automas/',
  lastUpdated: true,
  cleanUrls: true,
  themeConfig: {
    nav: [
      { text: 'Guide', link: '/guide/getting-started' },
      { text: 'SMS', link: '/sms/sending' },
      { text: 'CLI', link: '/cli/usage' },
      { text: 'npm', link: 'https://www.npmjs.com/package/automas' },
    ],
    sidebar: [
      {
        text: 'Guide',
        items: [
          { text: 'Getting started', link: '/guide/getting-started' },
          { text: 'Configuration', link: '/guide/configuration' },
          { text: 'Runtimes', link: '/guide/runtimes' },
          { text: 'Error handling', link: '/guide/errors' },
        ],
      },
      {
        text: 'SMS',
        items: [
          { text: 'Sending', link: '/sms/sending' },
          { text: 'Balance', link: '/sms/balance' },
          { text: 'API reference', link: '/sms/reference' },
          { text: 'Status codes', link: '/sms/status-codes' },
          { text: 'Provider API notes', link: '/sms/provider-notes' },
        ],
      },
      { text: 'CLI', items: [{ text: 'Command line', link: '/cli/usage' }] },
      { text: 'Project', items: [{ text: 'Releasing', link: '/contributing/releasing' }] },
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/anisafifi/automas' }],
    search: { provider: 'local' },
    editLink: { pattern: 'https://github.com/anisafifi/automas/edit/main/docs/:path' },
    footer: {
      message: 'MIT License. Not affiliated with or endorsed by Automas.',
      copyright: 'Copyright © 2027 Anis Afifi',
    },
  },
})
