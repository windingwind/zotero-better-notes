pref-title = Better Notes

menuEditor-resizeImage = Ridimensiona immagine
menuEditor-copy =  Copia link della nota...
menuEditor-copyLine = Copia link della riga { $line }
menuEditor-copySection = Copia link della sezione { $section }

templateEditor-templateType = Tipo
templateEditor-templateName = Nome

templateEditor-templateDisplayName =
    .QuickInsertV3 = Inserimento rapido (Link)
    .QuickImportV2 = Importazione rapida (Inserisci)
    .QuickNoteV5 = Nota rapida (Da annotazione)
    .ExportMDFileNameV2 = Esporta il nome del file
    .ExportMDFileHeaderV2 = Esporta l'intestazione del file MD
    .ExportMDFileContent = Esporta il contenuto del file MD
    .ExportLatexFileContent = Export LaTeX File Content

templateEditor-templateDisplayType =
    .system = Integrato
    .item = Elemento
    .text = Testo
    .unknown = ?

templateEditor-templateHelp =
    .system = Per scopi specifici, ad esempio generare link a una nota.
    .item = Può generare una porzione di nota da uno o più elementi di origine.
    .text = Può generare una porzione di nota. Non richiede alcun input.

syncManager-noteName = Nome nota
syncManager-lastSync = Ultima sincronizzazione
syncManager-filePath = Percorso Markdown
syncManager-detectConfirmInfo = Individuati {$total} file markdown sincronizzati nella cartella {$dir}
    {$new} nuovo/i, {$current} da aggiornare.
    Vuoi procedere con la modifica?

syncInfo-syncTo = Percorso Markdown
syncInfo-lastSync = Ultima sincronizzazione
syncInfo-sync = Sincronizza
syncInfo-unSync = Interrompi sincronizzazione
syncInfo-reveal = Mostra nella cartella
syncInfo-manager = Manager di sincronizzazione
syncInfo-export = Esporta come...
syncInfo-cancel = Chiudi

fileInterface-sync = Sincronizza in

sync-start-hint = La sincronizzazione automatica delle note è avviata ogni
sync-stop-hint = La sincronizzazione automatica delle note è disabilitata
sync-running-hint-title = Sincronizzazione note
sync-running-hint-check = Controlla status
sync-running-hint-updateMD = Aggiorna Markdown
sync-running-hint-updateNote = Aggiorna Note
sync-running-hint-diff = Conferma unione
sync-running-hint-finish = Terminato
sync-running-hint-synced = Sincronizzato
sync-running-hint-upToDate = Aggiornato
sync-autoLink-selectFolder-title = Better Notes - Sincronizzazione automatica nota collegata
sync-autoLink-selectFolder-text = Le note collegate sono sincronizzate in diverse cartelle. Scegli in quale cartella sincronizzare le note appena collegate:
sync-autoLink-added-hint = Nota collegata "{ $title }" aggiunta alla sincronizzazione in { $dir }

workspace-switchOutline = Cambia modalità dello schema
workspace-saveOutlineImage = Salva immagine
workspace-saveOutlineFreeMind = Salva mappa mentale
workspace-emptyWorkspaceGuideInfo = Nessuna nota aperta nello spazio di lavoro.
workspace-emptyWorkspaceGuideOpen = Scegli una nota da aprire
workspace-emptyWorkspaceGuideOr = o
workspace-emptyWorkspaceGuideCreate = Crea una nuova nota

editor-organizer-action = Organizza la nota con { $provider }
editor-organizer-restore = Ripristina la nota com’era prima del riordino
editor-organizer-confirm = Ripristinare la nota com’era prima dell’ultimo riordino? Verrà salvata una copia di backup locale della versione attuale.
editor-organizer-working = Riordino della nota in corso…
editor-organizer-organized = La nota è stata organizzata per argomento.
editor-organizer-restored = La versione precedente della nota è stata ripristinata.
editor-organizer-unavailable = Nessun risultato utilizzabile. La nota è rimasta invariata.
editor-organizer-conflict = La nota è stata modificata. Controlla le modifiche e riprova.
editor-organizer-images = Le immagini incorporate sono cambiate. Ripristino interrotto per proteggere gli allegati.
editor-organizer-busy = Questa nota è già in fase di elaborazione.
editor-organizer-unchanged = Non erano necessarie modifiche.
editor-organizer-error = Impossibile aggiornare la nota in modo sicuro. Controlla la nota e la copia di backup locale.

editor-toolbar-settings-openAsTab = Apri Nota in nuova scheda
editor-toolbar-settings-openAsWindow = Apri Nota in nuova finestra di BN
editor-toolbar-settings-showInLibrary = Mostra nella biblioteca
editor-toolbar-settings-insertTemplate = Inserisci template
editor-toolbar-settings-refreshTemplates = Aggiorna il contenuto dal template
editor-toolbar-settings-copyLink = Copia link (L{ $line })
editor-toolbar-settings-copyLinkAtSection = Copia link (Sez. { $section })
editor-toolbar-settings-openParent = Apri allegato
editor-toolbar-settings-export = Esporta nota corrente...
editor-toolbar-settings-refreshSyncing = Sincronizza ora
editor-toolbar-settings-updateRelatedNotes = Aggiorna note correlate
editor-toolbar-markdownMode = Modalità Markdown
editor-toolbar-settings-enterMarkdown = Modifica come Markdown
editor-toolbar-settings-exitMarkdown = Torna al testo formattato
markdownMode-loadError = Better Notes: impossibile aprire la nota in modalità Markdown
markdownMode-saveError = Better Notes: impossibile salvare le modifiche Markdown nella nota
editor-toolbar-md-heading = Intestazione
editor-toolbar-md-paragraph = Testo normale
editor-toolbar-md-bold = Grassetto
editor-toolbar-md-italic = Corsivo
editor-toolbar-md-strikethrough = Barrato
editor-toolbar-md-code = Codice inline
editor-toolbar-md-link = Collegamento
editor-toolbar-md-bulletList = Elenco puntato
editor-toolbar-md-orderedList = Elenco numerato
editor-toolbar-md-blockquote = Citazione
editor-toolbar-md-citation = Inserisci citazione
editor-toolbar-md-underline = Sottolineato
editor-toolbar-md-subscript = Pedice
editor-toolbar-md-superscript = Apice
editor-toolbar-md-textColor = Colore del testo
editor-toolbar-md-highlightColor = Evidenzia testo
editor-toolbar-md-clearFormat = Cancella formattazione
editor-toolbar-md-removeColor = Rimuovi colore
editor-toolbar-md-search = Trova e sostituisci

templatePicker-itemData-info = sono in uso nella biblioteca. Si prega di selezionare la sorgente dei dati:
templatePicker-itemData-useLibrary = Usa gli elementi selezionati nella biblioteca
templatePicker-itemData-useCustom = Altro.
templatePicker-itemData-title = Scegli la sorgente dei dati del template dell'elemento

alert-notValidCollectionError = Si prega di scegliere una collezione valida.
alert-notValidParentItemError = Nessun elemento genitore valido.
alert-syncImportedNotes = Si desidera sincronizzare le note importate con i file markdown?
alert-linkCreator-emptyNote = Non è possibile creare un link da/a una nota vuota. 
alert-templateEditor-shouldImport = Sembra che tu stia cercando di salvare direttamente un codice di condivisione di un template di nota. Vuoi importarlo come template?
alert-templateEditor-unsaved = You have unsaved changes in the template editor. Do you want to save them?

userGuide-start-title = Questo è Better Notes!
userGuide-start-desc = Better Notes è un potente strumento di gestione delle note che ti può aiutare a organizzare pensieri e idee durante la lettura di articoli scientifici. Questa guida ti aiuterà a prendere confidenza con Better Notes e ti mostrerà come usare al meglio le sue funzioni.
userGuide-start-close = Ricordami più tardi
userGuide-createNoteButton-title = Crea una nuova nota
userGuide-createNoteButton-desc = Puoi creare una nuova nota da qui: vuota o da un template.
userGuide-createNote-title = Crea una nuova nota
userGuide-createNote-desc = Sembra che tu non abbia ancora alcuna nota, creiamone una.
userGuide-createNoteFound-desc = Sono state trovate delle note nella tua biblioteca. Apriamone una come esempio.
userGuide-openNote-title = Apri nota
userGuide-openNote-desc = Puoi aprire una nota nella scheda di lavoro di Better Notes facendo doppio click su di essa.
userGuide-openNote-next = Apri nota
userGuide-workspace-title = Scheda della nota di lavoro
userGuide-workspace-desc = La scheda della nota è il luogo dove puoi modificare il contenuto della nota, vederne lo schema e gestirne le relazioni.
userGuide-workspaceEditor-title = Editor delle note
userGuide-workspaceEditor-desc = L'editor supporta testo ricco, righe di codice, codice matematico e altro.
userGuide-workspaceEditorToolbar-title = Editor delle note - Barra degli strumenti
userGuide-workspaceEditorToolbar-desc = La Barra degli strumenti fornisce un rapido accesso alle funzioni di editing più comuni.
    Puoi impostare le intestazioni, il colore del testo o dello sfondo, lo stile e inserire link o riferimenti.
userGuide-workspaceEditorLinkCreator-title = Editor delle note - Creazione guidata link
userGuide-workspaceEditorLinkCreator-desc = Con la creazione guidata dei link puoi creare un collegamento da/a un'altra nota.
userGuide-workspaceEditorMoreOptions-title = Editor delle note - Altre opzioni
userGuide-workspaceEditorMoreOptions-desc = Apri la nota in una nuova finestra, mostrala nella biblioteca, inserisci un template, copia il link, esporta la nota e altro.
userGuide-workspaceOutline-title = Schema
userGuide-workspaceOutline-desc = Lo schema mostra la struttura della nota. Puoi navigare tra le sezioni facendo click su una di esse.
userGuide-workspaceOutlineMode-title = Modalità dello schema
userGuide-workspaceOutlineMode-desc = Cambia la modalità dello schema per visualizzare la struttura della nota in modi diversi.
userGuide-workspaceOutlineSaveAs-title = Salva come
userGuide-workspaceOutlineSaveAs-desc = Puoi esportare la nota in diversi formati, come PDF, Markdown, MS Word, mind map e altri.
userGuide-workspaceNoteInfo-title = Informazioni della nota
userGuide-workspaceNoteInfo-desc = Puoi vedere, modificare e gestire i tag della nota, le relazioni e i link.
userGuide-finish-title = Fine del tutorial!
userGuide-finish-desc = Divertiti a usare Better Notes!
    Puoi visualizzare nuovamente il tutorial dal menu aiuto.

libraryGraph-title = Grafo delle relazioni tra note
libraryGraph-allLibraries = Tutte le biblioteche
libraryGraph-showUnlinked = Mostra note non collegate
libraryGraph-searchPlaceholder = Cerca note…
libraryGraph-rescan = Riscansiona
libraryGraph-rescan-tooltip = Ricostruisci l'indice dei collegamenti per tutte le note
libraryGraph-indexing = Indicizzazione delle note… { $done }/{ $total }
libraryGraph-stats = { $notes } note · { $links } collegamenti
libraryGraph-empty = Nessun collegamento tra note trovato. Crea collegamenti tra le note per vederli qui.
