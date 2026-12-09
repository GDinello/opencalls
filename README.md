# Open call aperte

Piccola web app con le open call per composizione, composizione multimediale e installazioni, aggiornata ogni giorno.

- `calls.json`: i dati. Ogni giorno si aggiorna solo questo file.
- `index.html`: la pagina. Se cambia, alzare `app-version` nel `<meta>` così l'app sul telefono si ricarica da sola.
- `sw.js`: service worker "prima la rete": online mostra sempre l'ultima versione, offline l'ultima salvata.

Campi di `calls.json`: `stato` è `ok` (compatibile), `verifica` (da verificare, con `motivo`) o `no` (non possibile, con `motivo`). `scadenza` è in formato `AAAA-MM-GG`; le call scadute spariscono da sole.
