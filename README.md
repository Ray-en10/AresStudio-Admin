# Ares3DApp

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.2.0.

The repository contains the Angular frontend and the Spring Boot API under `backend/`. Docker Compose provides PostgreSQL for local use; production database data is hosted separately and must not be committed to Git.

## Run locally with Docker

Install Docker Desktop, then from the repository root run:

```bash
docker compose up --build
```

Open [http://localhost:4200](http://localhost:4200), or use [http://127.0.0.1:4200](http://127.0.0.1:4200) if another local server is already using that address. Sign in with:

```text
Username: ares
Password: ares
```

The local stack runs the Angular frontend, Spring Boot API, and PostgreSQL. The database is persisted in a Docker volume, and the published ports are bound to your local machine only. These default credentials and the database password are for local development only; do not use them in a deployed environment. To stop the stack, press `Ctrl+C` and run `docker compose down`. To also delete the local database and start fresh, run `docker compose down --volumes`.

## Deploying to the web

For the Vercel frontend, Render API, hosted PostgreSQL, required environment variables, and first-deploy checks, see [DEPLOYMENT.md](DEPLOYMENT.md).

## Frontend development server

To run only the Angular frontend outside Docker, run:

```bash
npm install
npm start
```

The backend and PostgreSQL must also be running for login and API-backed features. For a complete local stack, use Docker Compose above.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
