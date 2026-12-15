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
# Lo script fa solo richieste GET e due POST a /api/ai con un task inesistente:
# il server le rifiuta prima di ogni chiamata a Claude, quindi nessun costo AI.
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
contenuto() {
  if grep -q '<div id="root">' "$CORPO"; then echo "app"
  elif grep -q 'Pagina non trovata' "$CORPO"; then echo "404.html"
  else head -c 60 "$CORPO" | tr '\n' ' '; fi
}
riga() { # <descrizione> <atteso> <ottenuto>
  local esito="NO"; [ "$2" = "$3" ] && esito="OK"
  printf '%-4s %-44s atteso %-14s ottenuto %s\n' "$esito" "$1" "$2" "$3"
}

echo "Indirizzo: $U ($( [ -n "$SEGRETO" ] && echo 'con bypass' || echo 'senza bypass'))"
echo
for voce in "/|200 app" "/esg|200 app" "/indirizzo-inesistente|404 404.html" "/data/offerte.json|200 json" "/cer/|308 → /cer" "/api/ai|405"; do
  percorso="${voce%%|*}"; atteso="${voce#*|}"
  IFS='|' read -r stato tipo redirect < <(richiesta GET "$percorso" -H 'Accept: text/html,application/json')
  case "$percorso" in
    /data/offerte.json) ottenuto="$stato $( [[ "$tipo" == application/json* ]] && echo json || echo "$tipo")" ;;
    /cer/) ottenuto="$stato → ${redirect#"$U"}" ;;
    /api/ai) ottenuto="$stato" ;;
    *) ottenuto="$stato $(contenuto)" ;;
  esac
  riga "GET $percorso" "$atteso" "$ottenuto"
done

# Controllo dell'origine di /api/ai. Task inesistente: un'origine accettata riceve 400
# (richiesta non valida), una rifiutata 403 (forbidden_origin).
for voce in "$U|400" "https://sito-estraneo.example|403"; do
  origine="${voce%|*}"; atteso="${voce##*|}"
  IFS='|' read -r stato _ _ < <(richiesta POST /api/ai -H 'Content-Type: application/json' -H "Origin: $origine" -d '{"task":"task-inesistente"}')
  riga "POST /api/ai da ${origine#https://}" "$atteso" "$stato"
done
