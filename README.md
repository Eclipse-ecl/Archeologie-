# Section archéologique

Registre en ligne de la section archéologique : expéditions, casiers des membres, entrepôt et ventes, trésorerie et salaires, pages des branches Arcanes, Vestiges, Rayonnement et Exploration.

Le site est un ensemble de fichiers statiques hébergés sur GitHub Pages. Les données sont dans une base Supabase (offre gratuite).

## Installation

### 1. Préparer la base Supabase

1. Ouvre le projet sur supabase.com, menu SQL Editor, puis New query.
2. Colle tout le fichier `supabase/installation.sql` et clique sur Run.

Le script se relance sans risque : il crée ce qui manque et met à jour les fonctions, sans toucher aux données.

### 2. Les comptes

Les comptes se créent avec un identifiant et un mot de passe. Un identifiant peut s'écrire avec des espaces et des majuscules : « Reika Gambe » est enregistré comme `reika.gambe`, et la connexion accepte les deux écritures. L'adresse e-mail est interne (`identifiant@archeologie.section`) et ne reçoit rien.

L'inscription passe par la fonction SQL `register`, qui crée le compte déjà confirmé. Supabase n'envoie donc aucun e-mail : le réglage « Confirm email » n'a pas d'effet sur le site, et la limite de 2 e-mails par heure du service d'e-mail gratuit ne bloque pas les inscriptions. Relancer le script débloque aussi les comptes créés quand l'inscription passait encore par les e-mails.

### 3. Mettre le site en ligne

Dans le dépôt GitHub : Settings → Pages → Build and deployment → Source : Deploy from a branch. Choisis la branche qui contient le site, le dossier `/ (root)`, puis Save. Une à deux minutes plus tard, le site répond à l'adresse https://eclipse-ecl.github.io/Archeologie-/.

### 4. Créer le premier compte

Le tout premier compte créé sur le site devient Gérance. Les suivants arrivent en attente et n'ont pas accès au site. À l'inscription, chacun coche une ou plusieurs branches souhaitées. La Gérance les voit sur sa carte dans Gérance → Inscriptions, choisit la branche principale et le rôle de la personne, coche si besoin d'autres branches, puis valide son inscription. Une inscription refusée reste dans la même page : on peut la remettre en attente ou supprimer le compte pour libérer l'identifiant.

### 5. Remplir l'Atlas

L'Atlas est la liste des lieux connus de la section. Il est vide au départ : ajoute les lieux déjà connus (Atlas des lieux → Ajouter un lieu). Les membres d'Arcanes et d'Exploration peuvent le faire, comme la Gérance. Un lieu absent de l'Atlas peut quand même servir, en saisie libre.

## Empêcher Supabase de s'endormir

Supabase met en pause un projet gratuit après une semaine sans activité. Le workflow `.github/workflows/supabase-keepalive.yml` appelle la base chaque matin, ce qui la garde active. Il lit l'adresse et la clé dans `js/config.js`.

- GitHub ne lance les tâches programmées que depuis la branche par défaut du dépôt.
- Pour vérifier tout de suite : onglet Actions → Supabase keep-alive → Run workflow.
- Le voyant de Gérance → Système affiche le dernier signal reçu. Il passe à l'orange après un jour sans signal.
- GitHub désactive les tâches programmées d'un dépôt resté 60 jours sans activité. Le workflow se réactive lui-même à chaque passage.

Si le projet a quand même été mis en pause, il se relance depuis le tableau de bord Supabase (Restore project). Les données restent.

## Fonctionnement

### Rôles

- Gérance : voit tout, valide les inscriptions, les changements de grade et la paie, règle les paramètres.
- Chef de branche : gère la page et les expéditions de sa branche principale, accueille les inscriptions et décide des demandes qui concernent sa branche.
- Membre : s'inscrit aux expéditions, consulte son casier et la page de ses branches.
- Intendance : un droit que la Gérance donne à qui elle veut (Gérance → Rôles, colonne Intendance). La personne gère l'entrepôt, les ventes, les prix et les demandes. La Gérance l'a toujours.

Un membre peut être dans plusieurs branches. Il a une branche principale, celle qu'il dirige s'il est chef, et d'autres branches en plus (« Aussi dans »). Chaque branche lui ouvre sa page et ses expéditions réservées. Avec Arcanes ou Exploration, il complète l'Atlas ; avec Rayonnement, il publie des annonces pour toute la section et tient le carnet des relations.

L'onglet Gérance → Rôles montre qui est à la Gérance et qui est dans chaque branche, chefs compris. On y change la branche principale, les autres branches ou le rôle de chacun, on peut ajouter un grade, puis on enregistre tout d'un coup. La fiche d'un membre (Gérance → Membres → Modifier) permet les mêmes changements. Le site garde toujours au moins une personne à la Gérance.

### Demandes

La page Demandes (menu principal) sert à trois choses :

- Changer de branche : un membre demande à passer dans une autre branche principale (en gardant l'ancienne ou non), à rejoindre une branche en plus ou à en quitter une. Le chef de la branche visée accepte ou refuse, et la Gérance peut décider de toutes les demandes. S'il n'y a pas de chef, la Gérance reçoit la demande. Quand un chef demande à changer de branche principale, seule la Gérance décide, et il redevient simple membre si elle accepte.
- Changer de grade : un membre demande un grade pour lui, ou son chef de branche le propose pour lui. Seule la Gérance valide les changements de grade. Elle peut aussi changer un grade directement dans Gérance → Rôles.
- Valider les inscriptions : un chef voit les inscriptions des personnes qui ont coché sa branche. Il les accueille dans sa branche comme membres, sans grade ; les autres branches cochées deviennent des demandes pour leurs chefs. S'il refuse, l'inscription reste en attente pour les autres branches cochées, ou passe en refusée s'il n'en reste aucune. La Gérance garde son onglet Gérance → Inscriptions, où elle choisit aussi le rôle et le grade.

Chaque décision envoie une notification à la personne concernée, avec la raison d'un refus si elle est donnée. La pastille du menu Demandes compte ce qui attend la décision de chacun.

Une page de branche n'est ouverte qu'aux membres de la branche et à la Gérance. Cette règle est appliquée par la base elle-même (Row Level Security), pas seulement par l'affichage.

### Expéditions

1. Quelqu'un clique sur « Lancer une expédition » et choisit le palier : Mineure, Majeure ou Légendaire.
2. Les membres cliquent sur « Je participe ».
3. Le créateur démarre l'expédition puis la termine : le site calcule la durée.
4. Il note ce qui a été rapporté et si le coffre a été ouvert, puis donne à chaque participant une note de 1 à 5 étoiles avec un commentaire.
5. À la clôture, le butin entre dans l'entrepôt. Chaque casier reçoit l'expédition avec sa durée, ce qui a été rapporté, la note et le commentaire.

Pendant l'expédition, un chrono affiche le temps passé sur le terrain, à la seconde près. Il avance tout seul sur la fiche de l'expédition, sur les cartes et au Quartier général, sans recharger la page, et il se cale sur l'heure du serveur pour que tout le monde voie le même temps. Quand le chef donne le départ ou signale le retour, la page des autres se met à jour d'elle-même. Au retour, la durée mesurée reste affichée à la seconde ; la paie compte en minutes.

Avant le départ, le créateur, le chef de la branche ou la Gérance peut annuler l'expédition. Une fois partie, elle a eu lieu : seule la Gérance peut encore l'annuler ou la supprimer. La suppression retire l'expédition de la liste et des casiers, puis prévient les participants. Pour une expédition clôturée, une case permet de retirer aussi son butin de l'entrepôt. Les énigmes et épreuves notées restent dans la liste, et l'historique de la paie ne change pas.

### Expédition du jour

Le lieu du jour est tiré au sort en jeu. Ensuite, quelqu'un clique sur « Lancer l'expédition du jour » au Quartier général et choisit ce lieu dans l'Atlas, ou tape son nom s'il n'y est pas encore. Toute la section est prévenue et chacun peut s'inscrire. Il n'y a qu'une expédition du jour par jour : si deux personnes la lancent en même temps, la seconde arrive sur celle de la première. Si le lieu change après coup (bouton « Modifier » de l'expédition), les inscrits sont prévenus.

### Énigmes et épreuves

La page Énigmes et épreuves est la liste que la section complète au fur et à mesure. Une énigme a son texte et sa réponse. Une épreuve (un obstacle ou un combat, par exemple) a un nom et une description. On y note aussi la façon de la réussir. Les deux ont un lieu, une difficulté de 1 à 5, des notes, et peuvent être marquées résolue ou réussie, avec le nom de la personne. Les réponses restent cachées jusqu'au clic. Ce qu'on note pendant une expédition (carte « Énigmes et épreuves » de l'expédition) arrive aussi dans la liste. Tout membre actif peut ajouter. L'auteur, la Gérance, Arcanes et le chef de l'expédition peuvent modifier. L'auteur et la Gérance peuvent supprimer.

### Planning

La page Planning montre les rendez-vous de la section, semaine par semaine ou sur un mois : réunions, fouilles, entraînements, séances d'écriture, événements. Les expéditions programmées et l'expédition du jour s'y ajoutent toutes seules. Le Quartier général affiche les rendez-vous des sept prochains jours.

- La Gérance ajoute des rendez-vous pour toute la section ou pour n'importe quelle branche.
- Un chef de branche en ajoute pour toute la section ou pour sa branche principale, et modifie ceux de sa branche.
- Les membres en ajoutent pour toute la section ou leurs branches si la Gérance coche « Tous les membres peuvent ajouter au planning » (Gérance → Paramètres).
- Chacun peut modifier, annuler ou supprimer ce qu'il a ajouté.

Un rendez-vous peut revenir chaque semaine, avec ou sans date de fin. « Annuler ce jour » retire une seule date sans toucher aux autres semaines, et « Rétablir ce jour » la remet. Un rendez-vous de branche peut être réservé aux membres de cette branche : les autres ne le voient pas. À l'ajout, la case « Prévenir les membres concernés » envoie une notification qui mène au bon jour du planning.

### Les branches

- Arcanes : la branche principale. Sa page classe les lieux par ce qu'ils ont rapporté.
- Vestiges : l'histoire et les traces écrites. Sa page liste les chroniques en cours et les expéditions clôturées qui n'ont pas encore la leur.
- Rayonnement : la mise en avant de l'archéologie, les recrutements et les relations avec les sections extérieures. Sa page suit les inscriptions en attente et les arrivées, donne le lien d'inscription à envoyer aux recrues (il ouvre directement le formulaire), et permet de publier une annonce pour toute la section. Le carnet des relations garde une fiche par section extérieure (contact, état de la relation, notes) et la liste des échanges avec elle : rencontres, accords, événements communs, incidents.
- Exploration : les missions dangereuses et les éclaireurs. Sa page réunit les rapports de reconnaissance et classe les lieux par danger.

### Entrepôt et ventes

Ressources de départ : chakra métal, minerai de fer, titane, pépite d'or, cuivre, charbon, résine, bois, peau, les lingots de fer, de titane et d'or, et 23 plans (plan ancien T2 à T4, plans de botte, gant, haut, bas, bague et collier T2 à T4, plans de boucle T3 et T4). Les prix de départ sont des exemples.

L'entrepôt range les ressources par catégorie : minerais, lingots, matériaux, plans et objets. Les plans s'affichent dans une armoire, une ligne par pièce et une colonne par tier. La barre de recherche trouve une ressource par son nom ou sa catégorie (« fer », « botte T3 », « plans »), et l'interrupteur « En stock » cache ce qui est à zéro. Les plans et les objets n'ont pas d'alerte de stock bas ; le réglage se change ressource par ressource dans Gérance → Ressources.

Le sac de voleur entre dans l'entrepôt et dans le butin, mais il ne se revend pas : il n'a pas de prix et une vente le refuse. Dans Gérance → Ressources, le réglage « Se revend » fait la même chose pour n'importe quelle ressource.

La Gérance et l'intendance :

- changent les prix avec le bouton « Prix » (Entrepôt, ou Gérance → Ressources pour la Gérance). Chaque changement reste visible dans la carte « Prix de vente » ;
- enregistrent une vente avec « Nouvelle vente » : les ressources sortent du stock et l'argent entre dans la trésorerie. La case « Vente hors entrepôt » enregistre une vente de ressources qui ne sont pas passées par le stock ;
- peuvent cocher « Remise de 10 % » : l'acheteur paie 10 % de moins sur toute la vente, et la raison de la remise est obligatoire ;
- retrouvent toutes les ventes dans la carte « Ce qui a été vendu », avec pour une vente remisée le prix d'avant barré, la remise et sa raison.

La Gérance peut annuler une vente : le stock et la trésorerie reviennent comme avant.

Tout membre peut faire une demande à l'entrepôt (du matériel, des ressources). La Gérance et l'intendance la reçoivent, y répondent et peuvent sortir les ressources du stock.

### Casier

Le casier de chaque membre range ses expéditions (durée, butin, note), ses médailles et, pour lui et la Gérance, ses salaires. Le bouton « Ajouter au casier » y met autre chose à la main :

- un objet que le membre garde, avec une quantité et, s'il le veut, la ressource qui lui donne son dessin ;
- une activité faite hors expédition, avec sa durée ;
- une note.

Chacun ajoute dans son propre casier, et la Gérance dans celui de n'importe qui (la personne reçoit une notification). Un ajout marqué « Privé » n'est visible que par le membre et la Gérance. Seuls l'auteur d'un ajout et la Gérance peuvent le modifier ou le retirer. Ces ajouts ne changent ni l'entrepôt ni la paie.

### Salaires et économie

Les salaires suivent ce que les expéditions rapportent. À la clôture d'une expédition, la valeur de son butin (aux prix de l'entrepôt) se partage en trois :

    part des participants = valeur du butin × part du rang
    part de l'économie    = valeur du butin × part de l'économie
    reste à la section    = ce qui reste, gardé dans le coffre de la section
    salaire d'un participant = part des participants × son poids ÷ total des poids

Valeurs de départ, toutes modifiables dans Gérance → Paramètres :

- part du rang : Mineure 40 %, Majeure 50 %, Légendaire 60 % ;
- part de l'économie : 30 % pour tous les rangs (avec la part du rang, elle ne peut pas dépasser 100 %) ;
- poids selon l'avis du chef d'expédition : 25 % pour 1 étoile, 60 % pour 2, 100 % pour 3 (ou sans avis), 125 % pour 4, 150 % pour 5 ;
- chef d'expédition : + 20 % de poids ;
- participant marqué absent : 0.

Exemple pour une Majeure qui rapporte 4 730 Ryō : 2 365 Ryō pour les participants, 1 419 Ryō pour l'économie, 946 Ryō restent à la section.

Les ressources qui ne se revendent pas (le Sac de voleur par exemple) ne comptent pas, et une expédition sans butin ne verse rien. La somme des salaires d'une expédition est exactement la part des participants. Le simulateur des paramètres montre les trois parts et le salaire d'un participant pour un butin donné, et la carte « Les 30 derniers jours » compare le butin des expéditions clôturées, les salaires, la part de l'économie et les ventes.

Dans Gérance → Paie, le site propose le salaire de chaque membre et la part de l'économie : celle des expéditions clôturées depuis la dernière paie. Les deux montants se corrigent avant de valider. À la validation, les salaires et la part de l'économie sortent de la trésorerie, les fiches de paie arrivent dans les casiers, et le reste est gardé dans le coffre de la section. La paie est refusée tant que le coffre ne couvre pas les salaires et la part de l'économie : il faut d'abord vendre des ressources. Chaque expédition affiche avec quelle paie sa part de l'économie a été versée.

### Nouveautés

À l'arrivée sur le site, une fenêtre « Nouveautés » montre à chaque membre ce qu'il n'a pas encore vu (les trois plus récentes). Une fois fermée, avec « J'ai lu », la croix ou Échap, elle ne revient plus avant la nouveauté suivante. La page Nouveautés du menu garde tout pour relire, avec un repère « Nouveau » pendant la visite, et le menu affiche le nombre de nouveautés pas encore lues.

La Gérance écrit les nouveautés depuis cette page, puis peut les modifier ou les supprimer. Une ligne qui commence par « - » devient un point de liste, une ligne vide sépare deux paragraphes. La personne qui publie ne voit pas la fenêtre pour sa propre nouveauté. Un compte créé après une nouveauté ne la voit pas dans la fenêtre, mais la trouve sur la page.

Le script d'installation ajoute deux nouveautés (les demandes, la part de l'économie) que les membres déjà inscrits verront une fois. Si la Gérance en supprime une, une relance du script ne la remet pas.

### Autres pages

Quartier général, Planning, Atlas des lieux, Énigmes et épreuves, Archives (les chroniques écrites par Vestiges), Statistiques, Trésorerie, Membres, Mon profil. La Gérance a aussi un journal de toutes les actions.

## Mises à jour

Après une mise à jour du site, relance `supabase/installation.sql` dans le SQL Editor.

Les membres n'ont rien à faire de leur côté. Chaque mise en ligne change la version demandée pour les fichiers du site, donc le navigateur ne mélange pas l'ancienne et la nouvelle version. Un onglet resté ouvert pendant la mise à jour la repère et se recharge tout seul au changement de page suivant. Si un nouveau fichier est ajouté dans `js/`, il faut l'ajouter aussi à la liste des modules en haut de `index.html`.

Pour changer de projet Supabase, remplace l'adresse et la clé publique dans `js/config.js` (Supabase → Project Settings → API Keys). La clé publique est faite pour être visible : ce sont les règles de la base qui protègent les données.

## Organisation des fichiers

- `index.html`, `css/`, `js/` : le site (une page par fichier dans `js/pages/`)
- `supabase/installation.sql` : toute la base, à coller dans le SQL Editor
- `vendor/` : copie locale de la bibliothèque Supabase
- `assets/` : images et polices
- `.github/workflows/supabase-keepalive.yml` : le signal quotidien
