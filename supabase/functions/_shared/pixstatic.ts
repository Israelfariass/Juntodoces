// Pix "copia e cola" estático (BR Code), para receber direto na conta do banco da loja (ex.: Nubank PJ),
// sem gateway. O valor e o nome do recebedor já vão preenchidos no código. O banco NÃO avisa o site
// quando o cliente paga: a loja confere no app do banco e marca "pago" no gestor.
// Padrão público do Banco Central: https://www.bcb.gov.br/estabilidadefinanceira/pix (Manual do BR Code).

export type PixConfig = { tipo?: string; chave?: string; nome?: string; cidade?: string } | null | undefined;

const tlv = (id: string, value: string) => id + String(value.length).padStart(2, "0") + value;

const ascii = (s: string, max: number) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9 ]/g, "").trim().toUpperCase().slice(0, max);

// CRC16/CCITT-FALSE (poly 0x1021, init 0xFFFF), exigido pelo BR Code
export function crc16(str: string): string {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function normalizeKey(tipo: string, chave: string): string {
  const raw = String(chave ?? "").trim();
  const digits = raw.replace(/\D/g, "");
  switch (tipo) {
    case "cnpj": case "cpf": return digits;
    case "telefone": return raw.startsWith("+") ? "+" + digits : "+55" + digits;
    case "email": return raw.toLowerCase();
    default: return raw; // chave aleatória
  }
}

export function buildStaticPix(cfg: PixConfig, totalCents: number, orderCode: string): string {
  const chave = normalizeKey(String(cfg?.tipo ?? ""), String(cfg?.chave ?? ""));
  const nome = ascii(String(cfg?.nome ?? ""), 25);
  const cidade = ascii(String(cfg?.cidade ?? ""), 15);
  if (!chave || !nome || !cidade) throw new Error("Pix da loja não configurado");
  if (!Number.isInteger(totalCents) || totalCents <= 0) throw new Error("Valor inválido");

  const txid = orderCode.replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  const body =
    tlv("00", "01") +
    tlv("26", tlv("00", "br.gov.bcb.pix") + tlv("01", chave)) +
    tlv("52", "0000") +
    tlv("53", "986") +
    tlv("54", (totalCents / 100).toFixed(2)) +
    tlv("58", "BR") +
    tlv("59", nome) +
    tlv("60", cidade) +
    tlv("62", tlv("05", txid)) +
    "6304";
  return body + crc16(body);
}

// QR Code em PNG (base64, sem o prefixo data:). Se a biblioteca falhar, o cliente ainda tem o copia e cola.
export async function qrBase64(text: string): Promise<string> {
  try {
    const QR = await import("npm:qrcode@1.5.4");
    const url: string = await QR.toDataURL(text, { margin: 1, width: 320, errorCorrectionLevel: "M" });
    return url.replace(/^data:image\/png;base64,/, "");
  } catch (err) {
    console.error("QR falhou", err);
    return "";
  }
}
