import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // @libsql/client é nativo do servidor: mantê-lo fora do bundle evita que o Next
  // tente empacotar o driver e seus binários opcionais.
  serverExternalPackages: ['@libsql/client'],
}

export default nextConfig
