/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  experimental: {
    serverComponentsExternalPackages: ["unpdf"],
  },
  // PDF uploads up to 25 MB pass through route handlers as multipart form data.
  // Body size is enforced manually in the upload route.
};

export default nextConfig;
