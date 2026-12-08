// Registro estruturado em JSON (uma linha por evento).
// No Cloud Run, o Cloud Logging interpreta os campos "severity" e "message".
// Nunca registrar tokens, senhas ou segredos.

function registrar(severity, evento, dados = {}) {
  console.log(
    JSON.stringify({
      severity,
      message: evento,
      evento,
      timestamp: new Date().toISOString(),
      ...dados
    })
  );
}

module.exports = { registrar };
