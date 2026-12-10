# tree-sitter-iota

A [tree-sitter](https://tree-sitter.github.io/) grammar for [Iota](https://github.com/coolcat702/iota),
with highlight, fold, indent, locals and tags queries.

## Neovim

Needs the `main` branch of [nvim-treesitter](https://github.com/nvim-treesitter/nvim-treesitter),
a C compiler and the `tree-sitter` CLI on your `PATH`.

With [lazy.nvim](https://github.com/folke/lazy.nvim):

```lua
{
  "nvim-treesitter/nvim-treesitter",
  lazy = false,
  build = ":TSUpdate",
  config = function()
    require("nvim-treesitter").setup()

    vim.filetype.add({ extension = { iota = "iota" } })

    -- tell nvim-treesitter where the Iota parser lives
    vim.api.nvim_create_autocmd("User", {
      pattern = "TSUpdate",
      callback = function()
        require("nvim-treesitter.parsers").iota = {
          install_info = {
            url = "https://github.com/coolcat702/tree-sitter-iota",
            branch = "master",
            queries = "queries",
          },
        }
      end,
    })

    -- highlighting (and optional folding) for Iota buffers
    vim.api.nvim_create_autocmd("FileType", {
      pattern = "iota",
      callback = function()
        vim.treesitter.start()
        vim.wo.foldexpr = "v:lua.vim.treesitter.foldexpr()"
      end,
    })
  end,
}
```

Then run `:TSInstall iota` once. `:TSUpdate` keeps it current.

To work on the grammar with a local checkout, use `path = "~/code/tree-sitter-iota"` instead of `url`.

## Notes on the syntax

- Types are ordinary expressions, so there is one expression grammar. Levels, loosest to tightest:
  `->`, `+`, `>`, `<`, `*`, `~`, application. `*` and `~` may be sections (`f ~`, `~ g`, `(*)`).
- `Module:name` is `module_name` followed by `qualified_segment`s. The colon has to touch the names
  on both sides; `x : T` is an annotation, not a qualified name.
- Identifiers may contain `-`, `.` and `/`, so `x->y` lexes as `x-` `>` `y`. Write `x -> y`. The
  compiler behaves the same way.
- Capitalized unqualified names are highlighted as types, because the grammar cannot tell a type
  from a constructor there. Qualified constructors (`List:Cons`) are highlighted as constructors.

## To update

When the language changes:

1. Edit `grammar.js`.
2. `npx tree-sitter generate` (commit the regenerated `src/`).
3. Add a case to `test/corpus/` and run `npx tree-sitter test`. `-u` fills in the expected tree;
   read it before committing, since it records whatever the parser did, errors included.
4. Check against the compiler:

      ```
      cd ../iota && cargo build --release --no-default-features
      cd ../tree-sitter-iota
      python3 scripts/compare_with_compiler.py --iota ../iota/target/release/iota ../iota/std ../iota/examples
      ```

      It reports every file the compiler and the grammar disagree on.

## Known gaps

- A GADT result type (`Cons x : Vec n a`) is only parsed in a `type` definition. The compiler also
  accepts it inside a `let` signature, which nobody should write.
- `Math : add` (spaces around the colon) is not a qualified name here.
- The grammar accepts a little more than the compiler in places (for example `Succ a` patterns are
  allowed everywhere, not only in type-level matches). It is a syntax highlighter's grammar, not a
  checker.

## License

MIT
