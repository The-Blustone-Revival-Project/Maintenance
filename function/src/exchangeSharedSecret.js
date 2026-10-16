import {
  ECDH,
  createECDH,
  createHash,
  createHmac,
  randomBytes,
} from "node:crypto";

export const P384_CURVE = "secp384r1";
export const PUBLIC_KEY_HEADER = Buffer.from(
  "3076301006072a8648ce3d020106052b81040022036200",
  "hex",
);

const P384_PRIVATE_KEY_LENGTH = 48;
const UNCOMPRESSED_P384_POINT_LENGTH = 97;
export const PUBLIC_KEY_BLOB_LENGTH =
  PUBLIC_KEY_HEADER.length + UNCOMPRESSED_P384_POINT_LENGTH;

const noStoreHeaders = {
  "Cache-Control": "no-store",
};

const badRequest = (error) => ({
  status: 400,
  jsonBody: { error },
  headers: noStoreHeaders,
});

const internalServerError = () => ({
  status: 500,
  jsonBody: { error: "The shared-secret exchange could not be completed." },
  headers: noStoreHeaders,
});

export const decodeBase64Url = (value) => {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new TypeError("Invalid Base64URL data");
  }

  const decoded = Buffer.from(value, "base64url");
  if (decoded.toString("base64url") !== value) {
    throw new TypeError("Non-canonical Base64URL data");
  }

  return decoded;
};

export const decodeClientPublicKey = (encodedPublicKey) => {
  const publicKey = decodeBase64Url(encodedPublicKey);

  if (
    publicKey.length !== PUBLIC_KEY_BLOB_LENGTH ||
    !publicKey.subarray(0, PUBLIC_KEY_HEADER.length).equals(PUBLIC_KEY_HEADER)
  ) {
    throw new TypeError("Unexpected P-384 public-key encoding");
  }

  const point = publicKey.subarray(PUBLIC_KEY_HEADER.length);
  if (point[0] !== 0x04) {
    throw new TypeError("The P-384 point must be uncompressed");
  }

  // OpenSSL verifies that the coordinates form a valid point on secp384r1.
  return ECDH.convertKey(point, P384_CURVE, undefined, undefined, "uncompressed");
};

export const loadServerKeyAgreement = (
  encodedPrivateKey = process.env.SHARED_SECRET_PRIVATE_KEY,
) => {
  const privateKey = decodeBase64Url(encodedPrivateKey);
  if (privateKey.length !== P384_PRIVATE_KEY_LENGTH) {
    throw new TypeError("SHARED_SECRET_PRIVATE_KEY must decode to 48 bytes");
  }

  const serverKeyAgreement = createECDH(P384_CURVE);
  serverKeyAgreement.setPrivateKey(privateKey);
  return serverKeyAgreement;
};

export const deriveSessionSecret = (serverKeyAgreement, clientPublicPoint) => {
  const dhSecret = serverKeyAgreement.computeSecret(clientPublicPoint);
  return createHash("sha384").update(dhSecret).digest();
};

export const buildPublicKeyBlob = (uncompressedPoint) => {
  if (
    uncompressedPoint.length !== UNCOMPRESSED_P384_POINT_LENGTH ||
    uncompressedPoint[0] !== 0x04
  ) {
    throw new TypeError("Expected an uncompressed P-384 public point");
  }

  return Buffer.concat([PUBLIC_KEY_HEADER, uncompressedPoint]);
};

export const generateAccessToken = () => {
  // The original token format is unknown. Keep this opaque and replaceable.
  return randomBytes(32).toString("base64url");
};

export const computeSignature = (derivedKey, responseBody) => {
  if (!Buffer.isBuffer(derivedKey) || derivedKey.length !== 48) {
    throw new TypeError("Expected a 48-byte SHA-384-derived key");
  }
  if (!Buffer.isBuffer(responseBody)) {
    throw new TypeError("Expected a raw binary response body");
  }

  return createHmac("sha384", derivedKey).update(responseBody).digest("base64");
};

const parsePublicKey = async (request) => {
  let formData;

  try {
    formData = await request.formData();
  } catch {
    return {
      error: "The request body must be application/x-www-form-urlencoded form data.",
    };
  }

  const fields = [...formData.entries()];
  if (fields.length !== 1 || fields[0][0] !== "publicKey") {
    return { error: "The request must contain exactly one publicKey form field." };
  }

  const encodedPublicKey = fields[0][1];
  if (typeof encodedPublicKey !== "string" || encodedPublicKey === "") {
    return { error: "The publicKey form field is required." };
  }

  try {
    return { clientPublicPoint: decodeClientPublicKey(encodedPublicKey) };
  } catch {
    return {
      error:
        "The publicKey must be the Base64URL-encoded P-384 DER public-key format expected by the protocol.",
    };
  }
};

export const exchangeSharedSecret = async (request) => {
  const parsedRequest = await parsePublicKey(request);
  if (parsedRequest.error) return badRequest(parsedRequest.error);

  try {
    const serverKeyAgreement = loadServerKeyAgreement();
    const serverPublicPoint = serverKeyAgreement.getPublicKey(undefined, "uncompressed");
    const derivedKey = deriveSessionSecret(
      serverKeyAgreement,
      parsedRequest.clientPublicPoint,
    );
    const responseBody = buildPublicKeyBlob(serverPublicPoint);

    return {
      status: 200,
      body: responseBody,
      headers: {
        ...noStoreHeaders,
        "Content-Type": "application/octet-stream",
        "PV-AccessToken": generateAccessToken(),
        "pv-signature": computeSignature(derivedKey, responseBody),
      },
    };
  } catch {
    return internalServerError();
  }
};