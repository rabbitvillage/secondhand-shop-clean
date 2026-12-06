const checkEnvVariables = require("./check-env-variables")
const path = require("path")

checkEnvVariables()

/**
 * Medusa Cloud-related environment variables
 */
const S3_HOSTNAME = process.env.MEDUSA_CLOUD_S3_HOSTNAME
const S3_PATHNAME = process.env.MEDUSA_CLOUD_S3_PATHNAME
const IMAGE_HOST_PROTOCOL =
  process.env.NEXT_PUBLIC_IMAGE_HOST_PROTOCOL || "https"
const IMAGE_HOST_HOSTNAME =
  process.env.NEXT_PUBLIC_IMAGE_HOST_HOSTNAME || "img.example.com"
const IMAGE_HOST_PATHNAME = process.env.NEXT_PUBLIC_IMAGE_HOST_PATHNAME || "/**"

/**
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  reactStrictMode: true,
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../.."),
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
    qualities: [50, 75],
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
      },
      {
        protocol: "https",
        hostname: "*.s3.*.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "*.s3.amazonaws.com",
      },
      ...(IMAGE_HOST_HOSTNAME
        ? [
            {
              protocol: IMAGE_HOST_PROTOCOL,
              hostname: IMAGE_HOST_HOSTNAME,
              pathname: IMAGE_HOST_PATHNAME,
            },
          ]
        : []),
      ...(S3_HOSTNAME && S3_PATHNAME
        ? [
            {
              protocol: "https",
              hostname: S3_HOSTNAME,
              pathname: S3_PATHNAME,
            },
          ]
        : []),
    ],
  },
}

module.exports = nextConfig
