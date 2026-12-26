"""python3 -m unittest discover -s tools"""
import os, subprocess, sys, tempfile, unittest
import docs_check as d

HEAD = "# T\n\nVersion: 1\\\nOwner: o\\\nClassification: internal\\\nCurrent as of: x\n\n"
TAIL = "\n## Document control\n"


class Check(unittest.TestCase):
    def run_on(self, files):
        with tempfile.TemporaryDirectory() as root:
            for name, text in files.items():
                p = os.path.join(root, name)
                os.makedirs(os.path.dirname(p), exist_ok=True)
                with open(p, "w", encoding="utf-8") as f:
                    f.write(text)
            return {(g, m) for _, g, _, m in d.check(root)[0]}

    def doc(self, body):
        return self.run_on({"docs/a.md": HEAD + body + TAIL})

    def test_clean(self):
        self.assertEqual(self.doc("## Two words\n[x](#two-words) [y](a.md#two-words)"), set())

    def test_links_and_anchors(self):
        got = self.doc("[a](nope.md) [b](#nope)")
        self.assertIn(("G1", "broken link nope.md"), got)
        self.assertIn(("G1", "missing anchor #nope"), got)

    def test_code_is_ignored(self):
        self.assertEqual(self.doc("   ```\n[a](nope.md)\n   ```\n~~~\n[b](nope.md)\n~~~\n`[c](nope.md)`"), set())

    def test_ids(self):
        got = self.doc("- **US-AA-1** x\n- **US-AA-1** y\nUS-AA-1..2 and CL-09")
        self.assertTrue(any(m.startswith("duplicate ID US-AA-1") for _, m in got))
        self.assertIn(("G2", "undefined ID US-AA-2"), got)
        self.assertIn(("G2", "undefined ID CL-09"), got)

    def test_header_and_counts(self):
        got = self.run_on({"docs/a.md": "# T\n\nVersion: 1\nOwner: o\n\nwe have 675 unit tests\n"})
        gates = {g for g, _ in got}
        self.assertEqual(gates, {"G3", "G6"})
        self.assertIn(("G3", "header lines render as one paragraph (no hard break)"), got)

    def test_mermaid_and_secret(self):
        got = self.doc("```mermaid\nflowchart LR\n a[b\n```\nAIza" + "A" * 30)
        self.assertEqual({g for g, _ in got}, {"G4", "G9"})

    def test_link_forms(self):
        got = self.doc('[t](gone.md "title") [s](<no file.md>)\n[r]: lost.md\n[c](A.md) [ok](a%2Emd)')
        for target in ("gone.md", "no file.md", "lost.md", "A.md"):
            self.assertIn(("G1", f"broken link {target}"), got)
        self.assertEqual(len(got), 4)

    def test_commands_paths_names(self):
        got = self.run_on({"docs/a.md": HEAD + "`npm run nope` `npm run ok` `src/no.ts` `src/yes.ts` `src/pages/XPage.tsx` `public.ghost` `public.real` `VITE_NO` `VITE_YES`" + TAIL,
                           "package.json": '{"scripts": {"ok": "x"}}', "src/yes.ts": "import.meta.env.VITE_YES",
                           "supabase/migrations/1.sql": "create table public.real ();"})
        self.assertEqual(got, {("G5", "no npm script nope"), ("G7", "cited path does not exist: src/no.ts"),
                               ("G7", "not in migrations: public.ghost"), ("G7", "not used anywhere: VITE_NO")})

    def test_ignored_files_may_be_cited(self):
        with tempfile.TemporaryDirectory() as root:
            os.makedirs(os.path.join(root, "docs"))
            subprocess.run(["git", "init", "-q", root], check=True)
            for name, text in ((".gitignore", "docs/local.md\n"), ("docs/a.md", HEAD + "`docs/local.md` `docs/gone.md`" + TAIL)):
                with open(os.path.join(root, name), "w") as f:
                    f.write(text)
            self.assertEqual([x[3] for x in d.check(root)[0]], ["cited path does not exist: docs/gone.md"])

    def test_secret_kinds_and_root_files(self):
        for secret in ("ghp_" + "a" * 36, "AKIA" + "A" * 16, "postgres://u:" + "hunter2pass@h:5432/db"):
            self.assertIn("G9", {g for g, _ in self.run_on({"docs/a.md": HEAD + TAIL, "plan.md": secret})}, secret[:4])
        self.assertEqual(self.doc("postgresql://postgres:[PASSWORD]@h/db"), set())

    def test_unclosed_fence(self):
        self.assertIn(("G4", "code fence is never closed"), self.doc("```\n[a](nope.md)"))

    def test_no_documents_fails(self):
        self.assertIn(("G0", "no documents found"), self.run_on({"x.txt": ""}))

    def test_cli_rejects_unknown_flag_and_ignores_cwd(self):
        script = os.path.abspath(d.__file__)
        with tempfile.TemporaryDirectory() as elsewhere:
            run = lambda *a: subprocess.run([sys.executable, "-B", script, *a], cwd=elsewhere, capture_output=True, text=True)
            self.assertEqual(run("--strcit").returncode, 2)
            self.assertNotIn("no documents found", run().stdout)

    def test_stale(self):
        with tempfile.TemporaryDirectory() as root:
            os.makedirs(os.path.join(root, "docs"))
            for name, t in (("docs/a.md", 100), ("src.ts", 200), ("docs/DOC_MAP.yml", 100)):
                with open(os.path.join(root, name), "w") as f:
                    f.write("docs/a.md: [src.ts]\n")
                os.utime(os.path.join(root, name), (t, t))
            self.assertEqual(d.stale(root), [("docs/a.md", "src.ts", 1)])


if __name__ == "__main__":
    unittest.main()
