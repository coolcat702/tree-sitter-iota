package tree_sitter_iota_test

import (
	"testing"

	tree_sitter "github.com/tree-sitter/go-tree-sitter"
	tree_sitter_iota "github.com/coolcat702/tree-sitter-iota/bindings/go"
)

func TestCanLoadGrammar(t *testing.T) {
	language := tree_sitter.NewLanguage(tree_sitter_iota.Language())
	if language == nil {
		t.Errorf("Error loading Iota grammar")
	}
}
