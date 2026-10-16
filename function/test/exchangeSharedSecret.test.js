import assert from "node:assert/strict";
import { createECDH, createHash, createHmac, generateKeyPairSync } from "node:crypto";
import test from "node:test";
import {
  PUBLIC_KEY_BLOB_LENGTH,
  PUBLIC_KEY_HEADER,
  buildPublicKeyBlob,
  computeSignature,
  decodeClientPublicKey,
  deriveSessionSecret,
  exchangeSharedSecret,
  generateAccessToken,
  loadServerKeyAgreement,
} from "../src/exchangeSharedSecret.js";

const TEST_SERVER_PRIVATE_KEY = Buffer.concat([
  Buffer.alloc(47),
  Buffer.from([1]),
]).toString("base64url");

const createRequest = (fields) => ({
  formData: async () => ({
    entries: () => fields[Symbol.iterator](),
  }),
});

const createFormRequest = (form = {}) => createRequest(Object.entries(form));

const createClientKeyAgreement = () => {
  const keyAgreement = createECDH("secp384r1");
  const publicPoint = keyAgreement.generateKeys(undefined, "uncompressed");

  return {
    keyAgreement,
    encodedPublicKey: buildPublicKeyBlob(publicPoint).toString("base64url"),
  };
};

test("performs P-384 ECDH and returns the signed raw public-key blob", async () => {
  process.env.SHARED_SECRET_PRIVATE_KEY = TEST_SERVER_PRIVATE_KEY;
  const client = createClientKeyAgreement();
  const response = await exchangeSharedSecret(
    createFormRequest({ publicKey: client.encodedPublicKey }),
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers["Cache-Control"], "no-store");
  assert.equal(response.headers["Content-Type"], "application/octet-stream");
  assert.match(response.headers["PV-AccessToken"], /^[A-Za-z0-9_-]{43}$/);
  assert.ok(Buffer.isBuffer(response.body));
  assert.equal(response.body.length, PUBLIC_KEY_BLOB_LENGTH);
  assert.equal(response.body.length, 120);
  assert.deepEqual(
    response.body.subarray(0, PUBLIC_KEY_HEADER.length),
    PUBLIC_KEY_HEADER,
  );

  const serverPublicPoint = decodeClientPublicKey(response.body.toString("base64url"));
  const sharedSecret = client.keyAgreement.computeSecret(serverPublicPoint);
  const derivedKey = createHash("sha384").update(sharedSecret).digest();
  const expectedSignature = createHmac("sha384", derivedKey)
    .update(response.body)
    .digest("base64");

  assert.equal(response.headers["pv-signature"], expectedSignature);
  assert.equal(Buffer.from(response.headers["pv-signature"], "base64").length, 48);
  assert.equal(response.jsonBody, undefined);
});

test("uses the configured persistent server private key across exchanges", async () => {
  process.env.SHARED_SECRET_PRIVATE_KEY = TEST_SERVER_PRIVATE_KEY;
  const firstClient = createClientKeyAgreement();
  const secondClient = createClientKeyAgreement();

  const first = await exchangeSharedSecret(
    createFormRequest({ publicKey: firstClient.encodedPublicKey }),
  );
  const second = await exchangeSharedSecret(
    createFormRequest({ publicKey: secondClient.encodedPublicKey }),
  );

  assert.deepEqual(first.body, second.body);
  assert.notEqual(first.headers["PV-AccessToken"], second.headers["PV-AccessToken"]);
});

test("loads a 48-byte Base64URL P-384 private scalar", () => {
  const server = loadServerKeyAgreement(TEST_SERVER_PRIVATE_KEY);

  assert.deepEqual(server.getPrivateKey(), Buffer.from([1]));
  assert.equal(server.getPublicKey(undefined, "uncompressed").length, 97);
});

test("derives SHA-384 of the same ECDH secret on both sides", () => {
  const client = createECDH("secp384r1");
  const server = createECDH("secp384r1");
  const clientPoint = client.generateKeys(undefined, "uncompressed");
  const serverPoint = server.generateKeys(undefined, "uncompressed");

  const serverDerivedKey = deriveSessionSecret(server, clientPoint);
  const clientDerivedKey = deriveSessionSecret(client, serverPoint);

  assert.equal(serverDerivedKey.length, 48);
  assert.deepEqual(serverDerivedKey, clientDerivedKey);
});

test("computes ordinary Base64 HMAC-SHA384 over raw response bytes", () => {
  const derivedKey = Buffer.alloc(48, 0x5a);
  const responseBody = Buffer.from([0x00, 0xff, 0x80, 0x41]);
  const expected = createHmac("sha384", derivedKey)
    .update(responseBody)
    .digest("base64");

  assert.equal(computeSignature(derivedKey, responseBody), expected);
  assert.equal(Buffer.from(expected, "base64").length, 48);
});

test("keeps opaque access-token generation isolated", () => {
  const first = generateAccessToken();
  const second = generateAccessToken();

  assert.match(first, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(first, second);
});

test("rejects a missing publicKey", async () => {
  const response = await exchangeSharedSecret(createFormRequest());

  assert.equal(response.status, 400);
  assert.deepEqual(response.jsonBody, {
    error: "The request must contain exactly one publicKey form field.",
  });
});

test("rejects duplicate or additional form fields", async () => {
  const client = createClientKeyAgreement();
  const requests = [
    createRequest([
      ["publicKey", client.encodedPublicKey],
      ["publicKey", client.encodedPublicKey],
    ]),
    createRequest([
      ["publicKey", client.encodedPublicKey],
      ["extra", "value"],
    ]),
  ];

  for (const request of requests) {
    const response = await exchangeSharedSecret(request);
    assert.equal(response.status, 400);
    assert.match(response.jsonBody.error, /exactly one publicKey/);
  }
});

test("rejects malformed or non-canonical Base64URL data", async () => {
  for (const publicKey of ["not+a-DER-public-key", "abcd="]) {
    const response = await exchangeSharedSecret(createFormRequest({ publicKey }));

    assert.equal(response.status, 400);
    assert.match(response.jsonBody.error, /P-384 DER public-key format/);
  }
});

test("rejects a P-384 key with a modified DER prefix", async () => {
  const client = createClientKeyAgreement();
  const publicKey = Buffer.from(client.encodedPublicKey, "base64url");
  publicKey[0] ^= 0x01;

  const response = await exchangeSharedSecret(
    createFormRequest({ publicKey: publicKey.toString("base64url") }),
  );

  assert.equal(response.status, 400);
  assert.match(response.jsonBody.error, /P-384 DER public-key format/);
});

test("rejects a public key for a different EC curve", async () => {
  const { publicKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const encodedPublicKey = publicKey
    .export({ format: "der", type: "spki" })
    .toString("base64url");
  const response = await exchangeSharedSecret(
    createFormRequest({ publicKey: encodedPublicKey }),
  );

  assert.equal(response.status, 400);
  assert.match(response.jsonBody.error, /P-384 DER public-key format/);
});

test("rejects an invalid P-384 point", async () => {
  const invalidPoint = Buffer.alloc(97);
  invalidPoint[0] = 0x04;
  const encodedPublicKey = Buffer.concat([PUBLIC_KEY_HEADER, invalidPoint]).toString(
    "base64url",
  );
  const response = await exchangeSharedSecret(
    createFormRequest({ publicKey: encodedPublicKey }),
  );

  assert.equal(response.status, 400);
  assert.match(response.jsonBody.error, /P-384 DER public-key format/);
});

test("rejects a body that cannot be parsed as form data", async () => {
  const response = await exchangeSharedSecret({
    formData: async () => {
      throw new TypeError("Unsupported content type");
    },
  });

  assert.equal(response.status, 400);
  assert.deepEqual(response.jsonBody, {
    error: "The request body must be application/x-www-form-urlencoded form data.",
  });
});

test("returns 500 when the persistent server private key is unavailable", async () => {
  delete process.env.SHARED_SECRET_PRIVATE_KEY;
  const client = createClientKeyAgreement();
  const response = await exchangeSharedSecret(
    createFormRequest({ publicKey: client.encodedPublicKey }),
  );

  assert.equal(response.status, 500);
  assert.deepEqual(response.jsonBody, {
    error: "The shared-secret exchange could not be completed.",
  });
});