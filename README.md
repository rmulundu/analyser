# Edulincore Result Analyser

Multi-tier Grade 7 examination analytics web application hosted statically on **GitHub Pages** and backed by **Firebase Authentication** and **Cloud Firestore**.

## Free GitHub Pages Deployment

1. Push all files (including `.github/workflows/deploy.yml`, `.npmrc`, and `firebase-applet-config.json`) to the `main` (or `master`) branch of a public GitHub repository.
2. In your GitHub repository, open **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Open **Firebase Console → Authentication → Settings → Authorized domains** and add `<your-github-username>.github.io` so Google Sign-In works on your live URL (`https://<your-github-username>.github.io/<repo-name>/`).

## Local Development

```bash
npm install
npm run dev
```

Build production static files:

```bash
npm run build
```
