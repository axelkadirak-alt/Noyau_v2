/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // typedRoutes désactivé : les cartes du dashboard utilisent des href dynamiques
  // (string), incompatibles avec le typage strict des routes en build prod.
};

export default nextConfig;
