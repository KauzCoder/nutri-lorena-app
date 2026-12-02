module.exports = ({ config }) => {
  if (process.env.EAS_BUILD === "true") {
    const apiUrl = process.env.EXPO_PUBLIC_API_URL;
    let url;
    try {
      url = new URL(apiUrl);
    } catch {
      throw new Error("Configure EXPO_PUBLIC_API_URL no ambiente do EAS com a URL HTTPS publica da API.");
    }
    const host = url.hostname.toLowerCase();
    const localHost = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)
      || host === "[::1]" || host === "0.0.0.0" || host.endsWith(".local");
    if (url.protocol !== "https:" || localHost) {
      throw new Error("O APK de entrega precisa de uma API HTTPS publica; localhost e IPs da rede local nao funcionam no celular do professor.");
    }
  }
  return config;
};
