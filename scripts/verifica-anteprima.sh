#!/bin/bash
# Verifica degli stati HTTP di Lumia: sito pubblico o anteprima Vercel.
#
# Uso:  bash scripts/verifica-anteprima.sh [indirizzo]
#       senza indirizzo controlla il sito pubblico, https://lumia-energy.vercel.app
#
# Sito pubblico: alla richiesta del codice basta premere Invio (nessun bypass).
# Anteprima protetta da Deployment Protection: serve il codice "Protection Bypass for
# Automation" (Vercel → progetto → Settings → Deployment Protection), che non compare a schermo,
# non viene salvato su disco e non passa negli argomenti di curl (dove sarebbe visibile
# nell'elenco dei processi): curl lo riceve dall'input, come file di configurazione.
# Lo script non contiene nessun segreto. Dopo la verifica il codice si può revocare.
#
# Lo script fa solo richieste GET e tre POST a /api/ai, tutte rifiutate prima di ogni chiamata
# a Claude, quindi nessun costo AI:
#  - due con un task inesistente, per il controllo dell'origine (400 o 403);
#  - una con un task valido e senza codice di accesso: arriva a 401 access_required solo se
#    AI_ATTIVA vale true, AI_CODICI_ACCESSO non è vuota e i contatori rispondono (in produzione
#    Upstash). Non consuma quote e non conta come codice sbagliato.
# In un'anteprima (Preview) i contatori possono stare in memoria: lì il 401 non prova Upstash.
#
# Esce con 1 se un controllo non torna; se l'AI risulta spenta (503 ai_disabled) dice perché.
set -uo pipefail

U="${1:-https://lumia-energy.vercel.app}"
U="${U%/}"
read -rsp "Codice di bypass (non viene mostrato; Invio se il sito non è protetto): " SEGRETO; echo

CORPO=$(mktemp)
trap 'rm -f "$CORPO"; unset SEGRETO' EXIT

# richiesta <metodo> <percorso> [argomenti curl in più...] → stampa "stato|tipo|redirect"
richiesta() {
  local metodo="$1" percorso="$2"; shift 2
  # senza codice la configurazione è vuota: nessun header di bypass
  { [ -n "$SEGRETO" ] && printf 'header = "x-vercel-protection-bypass: %s"\n' "$SEGRETO"; } |
    curl -s -K - -X "$metodo" -o "$CORPO" -w '%{http_code}|%{content_type}|%{redirect_url}' "$@" "$U$percorso"
}
# Codice d'errore di una risposta di /api/ai: {"error":{"code":"..."}}
codice_errore() { grep -o '"code":"[^"]*"' "$CORPO" | head -1 | cut -d'"' -f4; }
contenuto() {
  if grep -q '<div id="root">' "$CORPO"; then echo "app"
  elif grep -q 'Pagina non trovata' "$CORPO"; then echo "404.html"
  else head -c 60 "$CORPO" | tr '\n' ' '; fi
}
FALLITI=0
riga() { # <descrizione> <atteso> <ottenuto>
  local esito="NO"; [ "$2" = "$3" ] && esito="OK"
  [ "$esito" = "NO" ] && FALLITI=$((FALLITI + 1))
  printf '%-4s %-44s atteso %-24s ottenuto %s\n' "$esito" "$1" "$2" "$3"
}

echo "Indirizzo: $U ($( [ -n "$SEGRETO" ] && echo 'con bypass' || echo 'senza bypass'))"
echo
for voce in "/|200 app" "/esg|200 app" "/indirizzo-inesistente|404 404.html" "/data/offerte.json|200 json" "/cer/|308 → /cer" "/api/ai|405 method_not_allowed"; do
  percorso="${voce%%|*}"; atteso="${voce#*|}"
  IFS='|' read -r stato tipo redirect < <(richiesta GET "$percorso" -H 'Accept: text/html,application/json')
  case "$percorso" in
    /data/offerte.json) ottenuto="$stato $( [[ "$tipo" == application/json* ]] && echo json || echo "$tipo")" ;;
    /cer/) ottenuto="$stato → ${redirect#"$U"}" ;;
    /api/ai) ottenuto="$stato $(codice_errore)"; GET_AI="$ottenuto" ;;
    *) ottenuto="$stato $(contenuto)" ;;
  esac
  riga "GET $percorso" "$atteso" "$ottenuto"
done

# Controllo dell'origine di /api/ai. Task inesistente: un'origine accettata riceve 400
# (richiesta non valida), una rifiutata 403 (forbidden_origin).
for voce in "$U|400 invalid_request" "https://sito-estraneo.example|403 forbidden_origin"; do
  origine="${voce%|*}"; atteso="${voce##*|}"
  IFS='|' read -r stato _ _ < <(richiesta POST /api/ai -H 'Content-Type: application/json' -H "Origin: $origine" -d '{"task":"task-inesistente"}')
  riga "POST /api/ai da ${origine#http*://}" "$atteso" "$stato $(codice_errore)"
done

# AI pronta: task valido, nessun codice. Il server controlla AI_ATTIVA, i codici e i contatori,
# poi si ferma con 401 perché manca il codice: il modello non viene chiamato.
IFS='|' read -r stato _ _ < <(richiesta POST /api/ai -H 'Content-Type: application/json' -H "Origin: $U" -d '{"task":"bill-extract"}')
PRONTA="$stato $(codice_errore)"
riga "POST /api/ai senza codice (AI pronta)" "401 access_required" "$PRONTA"

if [ "$GET_AI" = "503 ai_disabled" ]; then
  echo
  echo "AI spenta: AI_ATTIVA non vale esattamente true (minuscolo, senza spazi) per questo ambiente,"
  echo "oppure è stata cambiata senza rifare il deploy (Vercel legge le variabili al deploy)."
elif [ "$PRONTA" = "503 ai_disabled" ]; then
  echo
  echo "AI_ATTIVA è a posto, ma l'AI si spegne più avanti. Due cause possibili:"
  echo " - AI_CODICI_ACCESSO vuota o assente per questo ambiente;"
  echo " - in produzione, Upstash: UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN mancano (se"
  echo "   l'integrazione le ha chiamate KV_REST_API_URL e KV_REST_API_TOKEN, il codice non le legge)"
  echo "   oppure Upstash non risponde."
  echo "Nei log di Vercel della funzione /api/ai: \"[limiti] Upstash non configurato\" o"
  echo "\"[limiti] Upstash non raggiungibile\" indicano Upstash; nessuna delle due, i codici."
  echo "Dopo aver cambiato una variabile serve un nuovo deploy."
fi

[ "$FALLITI" -eq 0 ] || exit 1
