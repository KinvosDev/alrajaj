# Plateforme AL-RABAJ — version Cloudflare Workers

- `public/` : le site (`index.html`, `lecture.html`) et les 3 espaces (`secretariat/`, `president/`, `tresorier/`)
- `serveur/hub.js` : le serveur commun (messages, publications, dons)
- `worker.js` + `wrangler.jsonc` : configuration du déploiement (nom du projet : `alrajaj`)

Le stockage `HUB` (KV) est créé automatiquement au premier déploiement. Les clés des espaces sont écrites dans `serveur/hub.js` (le dépôt doit rester privé).

---- Ancien guide (pour mémoire) ----

# Plateforme AL-RABAJ : site + 3 espaces connectés

Contenu du dossier (à déposer à la racine du dépôt GitHub du site) :

- `index.html` : le site (formulaires reliés à la plateforme)
- `secretariat/`, `president/`, `tresorier/` : les 3 espaces (applications installables)
- `functions/api/hub/[[path]].js` : le serveur commun (Cloudflare Pages Functions)

Ne supprimez pas vos autres fichiers `functions/` (par exemple `functions/api/activities…`) : ils restent tels quels.

## Mise en route (depuis le navigateur du téléphone, en mode « site pour ordinateur »)

1. Déposez ces fichiers dans le dépôt GitHub du site, puis laissez Cloudflare Pages redéployer.
2. Cloudflare → **Workers & Pages → KV** → **Create** un espace nommé `HUB`.
3. Projet Pages du site → **Settings → Bindings → Add → KV namespace** : nom de variable `HUB`, choisir l'espace `HUB`.
4. Projet Pages → **Settings → Variables and secrets** : ajouter 3 secrets, chacun avec une longue clé différente (20 caractères ou plus) :
   `KEY_SECRETARIAT`, `KEY_PRESIDENT`, `KEY_TRESORIER`.
5. **Redéployez** le projet (Deployments → Retry deployment).
6. Sur le téléphone de chaque responsable, ouvrez son espace :
   `https://votre-site/secretariat/`, `/president/` ou `/tresorier/`.
   - **Sauvegarde et accès → Connexion entre les espaces** : saisir la clé de cet espace, puis « Enregistrer et connecter ».
   - Installer : menu du navigateur → « Installer l'application » / « Ajouter à l'écran d'accueil ».

## Site en français et en anglais

Un bouton **FR | EN** est placé dans l'entête du site. Le choix est mémorisé sur l'appareil. À la première visite, un navigateur réglé en anglais ouvre le site en anglais ; on peut aussi partager un lien avec `?lang=en` ou `?lang=fr`. La traduction couvre tout le site : menus, pages, formulaires, messages, assistant (qui comprend aussi les questions en anglais) et la page de lecture des documents.

À savoir :
- Les textes publiés par le Secrétariat (titres, descriptions d'activités et d'actualités) restent dans la langue où ils ont été écrits.
- Les messages envoyés à l'ONG par les formulaires (adhésion, contact, partenariat) restent en français, pour l'équipe.
- La fenêtre de paiement FedaPay a sa propre langue.
- Pour corriger ou ajouter une traduction : les textes anglais sont dans le tableau `EN` du script placé en bas de `index.html`.

## Accès aux espaces depuis le site

Un clic sur le petit logo de l'entête ouvre la carte « Choisir un espace » : Espace privé, Espace président, Espace secrétaire, Espace trésorier.

## Code d'accès

Chaque espace s'ouvre avec le code par défaut **1234** à la première ouverture. Changez-le dans **Sauvegarde et accès → Code d'accès**.

## Qui reçoit quoi

- **Site → Secrétariat** : adhésions, contacts, partenariats ; ils arrivent dans « Demandes du site » (les dons et soutiens arrivent aussi chez le Président et le Trésorier, dans Messages).
- **Secrétariat → Président** : adhésions en attente, courriers à signer, actualités ; le Président les traite dans « À valider », et les décisions reviennent automatiquement au Secrétariat.
- **Trésorier ↔ Président** : demandes de dépense, autorisations, budget, recettes.
- **Secrétariat → Site** : dans « Publications du site », le Secrétaire crée une publication (activité, projet, réalisation ou actualité) avec titre, date, lieu, description, résultats, lien YouTube, jusqu'à 4 photos et un document PDF. Pour le PDF, le champ « Document joint » se règle sur **Lecture seule** (seule l'icône œil s'affiche sur le site) ou **Téléchargeable** (icônes œil et téléchargement). L'œil ouvre la page `lecture.html`, qui affiche uniquement le document. Statut « À valider » : le Président la voit dans « À valider » et la publie ; statut « Publié » : elle apparaît sur le site (rubriques, galerie, documents) à la prochaine synchronisation. Repasser en « Brouillon » la retire du site.
- **Messages** (tous les espaces) : envoyer un document (PDF ou image, 2,5 Mo maximum) ou une demande de validation à un autre espace ; le destinataire répond « Validé » ou « Refusé ».

La synchronisation se fait à l'ouverture, toutes les 30 secondes, et au bouton « Synchroniser maintenant ». Sans connexion, l'espace continue de fonctionner et se met à jour au retour du réseau. Les messages et documents sont conservés 90 jours.


## Don en ligne FedaPay → caisse du Trésorier

1. Dans `index.html` (site), renseigner `FEDAPAY_CLE_PUBLIQUE` avec la clé **publique** `pk_live_…` (jamais la clé secrète).
2. FedaPay → **Webhooks** → créer un webhook : adresse `https://votre-site/api/hub/fedapay`, événement **transaction.approved**. Copier le secret du webhook (`wh_live_…`).
3. Cloudflare → projet Pages → **Variables and secrets** : ajouter le secret `FEDAPAY_WEBHOOK_SECRET` avec cette valeur, puis redéployer.

Quand un don est approuvé, le serveur vérifie la signature FedaPay, puis le Trésorier reçoit automatiquement une recette « Don en ligne » (statut Vérifiée) avec le nom et le WhatsApp du donateur. Il peut imprimer le reçu (« Imprimer la fiche ») et remercier le donateur par WhatsApp (« Remercier »). Le Président est informé dans Messages. Un même don n'est jamais enregistré deux fois.

## Notifications

Sur chaque téléphone : **Sauvegarde et accès → Notifications → Activer les notifications**. Sur iPhone, installer d'abord l'application sur l'écran d'accueil (iOS 16.4 ou plus). Une alerte part pour : un message ou document reçu, une instruction du Président, un don en ligne, un élément à valider (Président), une dépense autorisée à payer (Trésorier). Les clés d'envoi sont créées automatiquement par le serveur : rien à configurer.

## Détails d'usage

- **Justificatifs** : chaque dépense accepte une photo et un PDF ; le Président les voit dans « À valider » avant d'autoriser. Les photos et PDF du Secrétariat (publications, actualités) sont aussi visibles par le Président.
- **Instructions du Président** : une décision adressée au Secrétaire Général, au Trésorier Général ou à tout le Bureau arrive dans Messages ; le destinataire touche « Marquer exécutée » et la décision passe à « Exécutée » chez le Président.
- **Suppressions** : supprimer un élément le supprime aussi chez les autres espaces à la synchronisation suivante.
- **Modifications simultanées** : pour une même ligne (recette, dépense, budget), le statut le plus avancé l'emporte, sinon la modification la plus récente.

## Documents en lecture seule : limites

- La page de lecture utilise la bibliothèque pdf.js, chargée depuis internet (cdnjs) : elle demande une connexion.
- En lecture seule, le document est affiché page par page, sans bouton de téléchargement, et son adresse ne s'ouvre pas directement dans le navigateur. Cela décourage l'enregistrement mais ne peut pas l'empêcher complètement (capture d'écran, par exemple).
