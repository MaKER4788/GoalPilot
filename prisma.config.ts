import { defineConfig } from '@prisma/config'

export default defineConfig({
  datasource: {
    url: 'postgresql://goalpilot:goalpilot@localhost:54322/goalpilot?schema=public',
  },
})
