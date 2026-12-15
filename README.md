# Team Roquette

Application web de gestion sportive, en développement.

## Socle technique provisoire

Le choix Next.js/React/SQLite ci-dessous est un choix de démarrage de l’implémentation, pas une validation explicite de la pile technologique par l’utilisateur.

- **Next.js + React** pour une application serveur unique.
- **SQLite intégré à Node.js 24** pour limiter les frais d’hébergement et éviter un service de base de données distinct. À déployer sur un VPS unique avec un volume persistant et des sauvegardes régulières.
- Pages publiques en lecture seule ; elles affichent le prénom complet et l’initiale du nom. La base active et les sauvegardes locales historiques ne conservent pas les noms de famille complets ; toute copie externalisée doit être vérifiée séparément.
- Un seul compte administrateur, configuré par variables d’environnement. Aucun compte par défaut n’est fourni.
- L’administration journalise les opérations métier. Les secrets et mots de passe ne sont jamais journalisés.
- Les tentatives de connexion sont limitées temporairement en mémoire par IP ; en production, le serveur Node doit rester derrière un reverse proxy qui fixe les en-têtes client et ne doit pas être exposé directement.

SQLite utilise ici l’API intégrée `node:sqlite` de Node 24. L’avertissement de disponibilité expérimentale peut s’afficher. Si le déploiement cible un runtime incompatible, il faudra basculer vers PostgreSQL plutôt que désactiver les vérifications de sécurité.
