  </main>

  <footer class="border-t border-slate-200 bg-white mt-auto no-print">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
      <span><?= esc($branding['organization_name'] ?? 'Edulincore Result Analyser') ?> · analyser.edulincore.site</span>
      <span>EduLinCore Technologies · support@edulincore.com</span>
    </div>
  </footer>

  <script>
    window.ZAMBIA_PROVINCES = <?= json_encode(ZAMBIA_PROVINCES, JSON_UNESCAPED_UNICODE) ?>;
  </script>
  <script src="<?= esc(appUrl('assets/app.js')) ?>"></script>
</body>
</html>
