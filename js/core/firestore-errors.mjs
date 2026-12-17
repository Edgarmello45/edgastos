// Normaliza o código de negação do Firestore entre versões do SDK.
// Exemplos aceitos: "permission-denied" e "firestore/permission-denied".
export function isFirestorePermissionDenied(error) {
  const code = String(error?.code || "").toLowerCase();
  return code === "permission-denied" || code.endsWith("/permission-denied");
}
