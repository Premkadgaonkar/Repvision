import {defineConfig} from 'vite'
const repository=(process.env.VITE_REPOSITORY||process.env.GITHUB_REPOSITORY)?.split('/')[1]
export default defineConfig({
  base:repository?`/${repository}/`:'/',
  server:{host:'127.0.0.1',port:5173,strictPort:true}
})
