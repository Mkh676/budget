# Règles du budget

Règles de calcul décidées avec les utilisateurs. Toute modification du code doit les respecter.
Le dépôt est public : n'écrire ici aucun nom réel, e-mail ou IBAN.

## Dépenses et revenus

- Une dépense, c'est de l'argent qui sort. Une rentrée d'argent, c'est un revenu.
  Exemple : +150 € reçus et 140 € dépensés dans la même catégorie = 140 € de dépenses et 150 € de revenus.
- Exception : dans les catégories où un remboursement annule une partie du coût (santé, assurance,
  mutuelle…), le remboursement diminue la dépense. Réglable par catégorie (« Remboursements déduits
  de la dépense ») et par ligne (badge ⇄). Une catégorie ne descend jamais sous 0 € ; le surplus est un revenu.
- Les mouvements internes (entre les comptes des membres du foyer, ou entre eux) ne sont jamais
  des dépenses ni des revenus.

## Virements nommant un membre du foyer

Un virement (entrant ou sortant) dont le libellé nomme un membre du foyer (son nom dans l'app ou
le titulaire d'un de ses comptes bancaires) :

- **S'il a une correspondance sur un compte connecté** (n'importe lequel du foyer : le même montant
  dans l'autre sens) → **virement interne** (neutre).
- **S'il n'a pas de correspondance** → l'argent va vers (ou vient d') un compte du membre qui
  n'est pas connecté à l'app (Livret A, LDD…) → **épargne** : un virement sortant l'alimente, un
  virement entrant la diminue (retrait).

Les lignes classées à la main par l'utilisateur ne sont jamais modifiées automatiquement.

À confirmer avant de coder :
- la tolérance de date pour la correspondance (proposé : ±3 jours, montant exact) ;
- où compter l'épargne faite depuis un compte perso vers l'épargne commune (LDD) : dans le Perso
  ou dans le Foyer ;
- les noms de titulaires apparentés mais qui ne sont pas un membre du foyer.

## Total du foyer

- Épargné = revenus − dépenses, en ignorant les mouvements internes.
- Les relevés des comptes d'épargne servent seulement à savoir où est l'argent (« Placé »).
