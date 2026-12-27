# The rules every scene shares. A scene's Makefile (scenes/<scene>/Makefile) includes this file
# first and adds targets of its own after it. Make runs in the scene's folder, and so does every
# program it starts; everything built goes into the scene's build/ (git-ignored).
#
# The common targets, which the top-level Makefile runs on every scene:
#
#   make                       build the scene into build/scene/
#   make check                 type-check, load-test and test the scene (+ tickr-scene check)
#   make test                  run the scene's tests (test/*.ts)
#                              (tests run TEST_JOBS at a time: by default two fewer than the CPUs;
#                              e.g. TEST_JOBS=2 on a machine short of memory, TEST_JOBS=1 for one at
#                              a time; make's own -jN, when given, limits them instead)
#   make clean                 remove build/
#
# The other targets every scene has, run in the scene's folder:
#
#   make render                build, then render with tickr-scene
#   make scrub                 render the scrub tests in scrub.txt (needs the toolkit): play, scrub
#                              back half way, play on, and check every replayed tick matches playing forward
#   make debug [DEFINE="NAME=VALUE"]
#                              a build with constants overridden, in build/debug/
#   make run TEST=journey ARGS=30 [DEFINE=...]
#                              run one test with arguments, showing its output
#   make tool TOOL=whimsy [SECS=14 DEFINE=...]
#                              render a test scene from tools/<tool>.ts (one frame a second) to
#                              build/tool/<tool>/, every frame tiled into <tool>.png
#   make headless              check that the scene's HEADLESS modules reach no rendering code
#
# A modular scene's entry is src/main.ts; scripts/flatten.ts follows its imports into one
# TypeScript scene.ts. A scene with a scene.ts beside its scene.json instead is copied as is.
# A test is a Node program in test/ that exits non-zero when it fails.
# check also runs scrub when the toolkit is installed and the scene has a scrub.txt, and headless
# when the scene lists HEADLESS modules.

ROOT  := $(abspath $(dir $(lastword $(MAKEFILE_LIST)))..)
SCENE := $(notdir $(CURDIR))
include $(ROOT)/scripts/deps.mk
.DEFAULT_GOAL := all

# The tickr-scene toolkit, installed in the project (git-ignored); it runs on the Node it ships.
# A git worktree that has none of its own uses the main checkout's, which sits beside the .git
# directory every worktree shares.
TICKR_HOME ?= $(firstword $(wildcard $(ROOT)/.tickr-scene) \
  $(dir $(shell git -C $(ROOT) rev-parse --path-format=absolute --git-common-dir 2>/dev/null)).tickr-scene)
TICKR_BIN   = $(TICKR_HOME)/node_modules/.bin/tickr-scene
TICKR       = PATH="$(TICKR_HOME)/node/bin:$$PATH" $(TICKR_BIN)
FLATTEN     = node $(ROOT)/scripts/flatten.ts
# A scene whose tests, tools and debug builds need a module that the built scene has not got names it in
# FIRST: it runs before the entry of each of those builds (long-day's building designs, which the scene
# reads from an asset). FINISHED=1 leaves it out, for a build that runs as the built scene does.
FIRST ?=
first = $(if $(FIRST),$(if $(filter 1,$(FINISHED)),,--first $(FIRST)))
DEFINES     = $(addprefix --define ,$(DEFINE))
OUT        := build/scene
# frames-in-order concatenates the stills a render's png output wrote into a folder, named
# t-<t>.png, in order of t for ffmpeg's image2pipe input. A glob would sort t-10.000.png before
# t-2.000.png.
# $(call frames-in-order,dir)
frames-in-order = (cd $(1) && ls t-*.png | sort -t- -k2 -n | xargs cat)
need-toolkit = test -x "$(TICKR_BIN)" || { echo "no tickr-scene toolkit in $(TICKR_HOME); see README" >&2; exit 1; }

# Bundle a built scene.ts for Node with esbuild: tickr's pinned specifiers ("three@0.187.0")
# are aliased to the devDependency of the same package. A FINISH step may leave out the spaces and
# line breaks of the imports. $(call node-bundle,in.ts,out.mjs)
node-bundle = $(BIN)/esbuild $(1) --bundle --platform=node --format=esm --log-level=error \
  $$(grep -oE '(^|;)import[^;]*from ?"[^".][^"]*@[0-9][^"]*"' $(1) | sed -E 's/.*"(.+)@([^@"]+)"$$/--alias:\1@\2=\1/' | sort -u) \
  --outfile=$(2)
# node-program builds a Node program from an entry and the modules it imports: it flattens them
# into dir/scene.ts and bundles that into dir/<entry's name>.mjs. It loads FIRST even with FINISHED=1,
# which is for scenes: a program the prebuild runs, such as long-day's maps, needs the designs too.
# $(call node-program,entry.ts,dir[,flatten options])
node-program = mkdir -p $(2) && $(FLATTEN) $(1) --root src $(if $(FIRST),--first $(FIRST)) $(3) > $(2)/scene.ts && \
  $(call node-bundle,$(2)/scene.ts,$(2)/$(basename $(notdir $(1))).mjs)

# A scene whose build packs assets of its own names their folder in PACKED, and has its prebuild
# target write them (long-day's world, in build/world/). Every target that flattens the scene's
# modules runs prebuild first.
PACKED ?=
prebuild:
# A scene whose flattened source needs a last step before tickr has it names the command in FINISH,
# which is given the flattened file and the file to write (long-day's tools/finish.ts leaves out
# comments, types and spaces). The built scene always takes that step, and a debug or tool build takes it with
# FINISHED=1.
FINISH ?=
FINISHED ?=
# $(call finish,file)
finish = $(if $(FINISH),$(FINISH) $(1) $(1),true)

# A build's scene.json: the scene's own, with any assets a build step packed listed too
# (scripts/scenejson.ts). $(call scene-json,dst)
scene-json = node $(ROOT)/scripts/scenejson.ts . $(1) $(PACKED)
# Copy the scene's assets for the toolkit, which finds each asset by its scene.json name with no
# extension (assets/logo.png -> assets/logo), and the files directly in PACKED (the TypeScript a
# build step writes beside them is not an asset). $(call copy-assets,dst)
copy-assets = rm -rf $(1) && mkdir -p $(1) && \
  for f in assets/* $(if $(PACKED),$(PACKED)/*); do [ -f "$$f" ] || continue; n=$$(basename "$$f"); case "$$n" in *.tmp|*.ts) continue;; esac; d="$(1)/$${n%.*}"; \
    if [ -e "$$d" ]; then echo "$(SCENE): two assets named $${n%.*} (extensions are dropped)" >&2; exit 1; fi; cp "$$f" "$$d"; done
# scene-dir builds a tickr scene directory for the toolkit: it flattens an entry into dir/scene.ts
# and writes the scene's scene.json and assets beside it.
# $(call scene-dir,entry.ts,dir[,flatten options])
scene-dir = mkdir -p $(2) && $(FLATTEN) $(1) --root src $(first) $(3) > $(2)/scene.ts && $(if $(filter 1,$(FINISHED)),$(call finish,$(2)/scene.ts) && )\
  $(call scene-json,$(2)) && $(call copy-assets,$(2)/assets)

.PHONY: all check test clean render scrub debug run tool modules toolkit-check scrub-if headless prebuild FORCE
.DELETE_ON_ERROR:

all: $(OUT)/scene.ts
	@$(call scene-json,$(OUT))
	@$(call copy-assets,$(OUT)/assets)
	@echo "$(SCENE) -> scenes/$(SCENE)/$(OUT)/"

# The built scene.ts is regenerated on every build (flattening takes well under a second) and
# replaced only when its content changes. Timestamps can't be trusted here: `tickr-scene pull`
# into build/scene/ rewrites scene.ts with the published source and a newer mtime, which would
# otherwise leave that published source in place and get it published again. The scene's source
# leaves the comments out (flatten.ts --strip-comments, or the scene's FINISH), to fit under tickr's
# cap on a scene's source; the test, debug and tool builds keep them.
replace-if-changed = if cmp -s $(1).tmp $(1); then rm -f $(1).tmp; else mv -f $(1).tmp $(1); fi
ifneq ($(wildcard src/main.ts),)
$(OUT)/scene.ts: FORCE | prebuild $(DEPS)
	@mkdir -p $(@D)
	@$(FLATTEN) src/main.ts --root src$(if $(FINISH),, --strip-comments) > $@.tmp
	@$(call finish,$@.tmp)
	@$(call replace-if-changed,$@)
else
$(OUT)/scene.ts: scene.ts FORCE
	@mkdir -p $(@D)
	@cp $< $@.tmp
	@$(call replace-if-changed,$@)
endif

FORCE:

clean:
	rm -rf build

# (The built scene.ts alone, as tickr will see it: not the test, debug and tool builds beside it,
# which may be left over from older sources. The last step runs the modules' type check, the
# tests and the other checks side by side.)
check: all
	@printf '{ "extends": "$(ROOT)/tsconfig.base.json", "include": ["scene/scene.ts", "$(ROOT)/types/tickr-scene.d.ts"] }\n' > build/tsconfig.json
	@$(BIN)/tsc -p build/tsconfig.json && echo "ok   $(SCENE): $(OUT)/scene.ts"
	@$(call node-bundle,$(OUT)/scene.ts,$(OUT)/load.mjs) && \
	 node --input-type=module -e 'await import("./$(OUT)/load.mjs")' && echo "ok   $(SCENE): loads (top-level code runs in order)"
	@$(MAKE) --no-print-directory -s $(if $(findstring jobserver,$(MAKEFLAGS)),,-j$$(( $(TEST_JOBS) + 2 ))) modules test toolkit-check scrub-if headless

# The type check of the scene's modules (its tsconfig.json), for check.
modules:
	@if [ -f tsconfig.json ]; then $(BIN)/tsc -p . && echo "ok   $(SCENE): modules"; fi

toolkit-check:
	@if [ -x "$(TICKR_BIN)" ]; then \
	   if $(TICKR) check $(OUT) > build/toolkit-check.txt 2>&1; then grep -v '^no type errors$$' build/toolkit-check.txt; echo "ok   $(SCENE): tickr-scene check"; \
	   else cat build/toolkit-check.txt; echo "FAIL $(SCENE): tickr-scene check"; exit 1; fi; \
	 else echo "skip $(SCENE): tickr-scene check (no toolkit in $(TICKR_HOME); see README)"; fi
scrub-if:
	@if [ -x "$(TICKR_BIN)" ] && [ -f scrub.txt ]; then $(MAKE) --no-print-directory -s scrub; \
	 else echo "skip $(SCENE): scrub check (needs the toolkit and scrub.txt)"; fi

# The modules a scene runs without drawing (HEADLESS, which its Makefile sets: Long Day's journey),
# each bundled with three.js cut down to its maths classes (scripts/three-math.ts). esbuild fails
# on any other three.js class a module's imports reach, so rendering code stays out of them; the
# bundle is then loaded, so their top-level code runs without it too.
HEADLESS ?=
headless: | prebuild $(DEPS)
	@for e in $(HEADLESS); do out=build/headless/$$(basename $$e .ts).mjs; \
	  if $(BIN)/esbuild $$e --bundle --platform=node --format=esm --log-level=error --log-override:import-is-undefined=error \
	       $$(grep -rhoE '"three@[^"]+"' src | sort -u | sed -E 's|"(.*)"|--alias:\1=$(ROOT)/scripts/three-math.ts|') --outfile=$$out && \
	     node --input-type=module -e "await import('./$$out')"; then echo "ok   $(SCENE): $$e is headless"; \
	  else echo "FAIL $(SCENE): $$e reaches rendering code (three.js past its maths classes)"; exit 1; fi; done

# Each test is built from its own imports into build/test/<test>/ and run, TEST_JOBS at a time
# (by default two fewer than the CPUs, leaving room for check's scrub renders); their results are
# reported in order once all are done, a test's output only when it fails. The tests run after
# prebuild, since they import what it writes.
TESTS := $(wildcard test/*.ts)
TEST_JOBS ?= $(shell n=$$(sysctl -n hw.ncpu 2>/dev/null || nproc 2>/dev/null || echo 2); echo $$(( n > 3 ? n - 2 : 1 )))
test: | prebuild $(DEPS)
	@$(if $(TESTS),$(MAKE) --no-print-directory -s $(if $(findstring jobserver,$(MAKEFLAGS)),,-j$(TEST_JOBS)) $(patsubst test/%.ts,run-test/%,$(TESTS)))
	@fail=0; for t in $(TESTS); do \
	  n=$$(basename $$t .ts); out=build/test/$$n; \
	  if [ "$$(cat $$out/status 2>/dev/null)" = 0 ]; then echo "ok   $(SCENE): test/$$n.ts"; \
	  else cat $$out/output.txt; echo "FAIL $(SCENE): test/$$n.ts"; fail=1; fi; \
	done; exit $$fail
# (One test, run-test/<test>: its exit code to build/test/<test>/status, for test.)
run-test/%: FORCE | $(DEPS)
	@out=build/test/$*; mkdir -p $$out; echo running > $$out/status; \
	{ $(call node-program,test/$*.ts,$$out) && node $$out/$*.mjs; } > $$out/output.txt 2>&1; echo $$? > $$out/status

# Scrub tests: each line of scrub.txt is a run spec for the scene's test entry (SCRUB_ENTRY, which
# the scene's Makefile sets), with `scrub=<s>`: the build plays s seconds, scrubs back to half way
# and plays on at 2.1x, logging every presentation tick; every tick played again after the scrub
# must log what it did the first time (scripts/scrubcheck.awk). `swap` says the trucks must change
# on the way. A case builds into build/scrub/<n>/, and SCRUB_ARGS, given the line, prints the
# render arguments it needs (SCRUB_PREP builds it first). A case's render lifts the deadline on each
# call with `timeout none`. Its first call catches up the start, which takes longer than the
# preview's deadline while the tests run beside it.
SCRUB_ENTRY ?= src/main.ts
SCRUB_PREP  ?= true
SCRUB_ARGS  ?= true
scrub: | prebuild $(DEPS)
	@$(need-toolkit)
	@$(call copy-assets,build/scrub/assets)
	@$(SCRUB_PREP)
	@cn=0; grep -Ev '^[[:space:]]*(#|$$)' scrub.txt | \
	{ while read -r line; do \
	  cn=$$((cn + 1)); out=build/scrub/$$cn; mkdir -p $$out; echo "FAIL $(SCENE): scrub check $$cn (did not finish)" > $$out/result.txt; \
	  { swap=0; for w in $$line; do [ "$$w" = swap ] && swap=1; done; \
	    secs=$$(echo "$$line" | sed -nE 's/(^|.* )scrub=([0-9]+).*/\2/p'); \
	    printf 'RUN_SPEC=%s\n' "$$line" > $$out/defines.txt; \
	    if [ -z "$$secs" ]; then echo "scenes/$(SCENE)/scrub.txt: no scrub= in: $$line"; echo "FAIL $(SCENE): scrub check $$cn"; \
	    elif ! { $(FLATTEN) $(SCRUB_ENTRY) --root src $(first) --define-file $$out/defines.txt > $$out/scene.ts && \
	             $(call scene-json,$$out) && mkdir -p $$out/assets && cp build/scrub/assets/* $$out/assets/ && \
	             rargs=$$($(SCRUB_ARGS) "$$line"); }; then \
	      echo "FAIL $(SCENE): scrub check $$cn, building $$line"; \
	    elif ! $(TICKR) render $$out --steps "timeout none; render $$(( secs * 5 / 4 + 1 ))" $$rargs > $$out/log.txt 2>&1; then \
	      tail -5 $$out/log.txt; echo "FAIL $(SCENE): scrub check $$cn, $$line (log: $$out/log.txt)"; \
	    elif r=$$(awk -v swap=$$swap -f $(ROOT)/scripts/scrubcheck.awk $$out/log.txt); then echo "ok   $(SCENE): scrub check $$cn ($$r)"; \
	    else echo "$$r"; echo "FAIL $(SCENE): scrub check $$cn, $$line (log: $$out/log.txt)"; fi; \
	  } > $$out/result.txt.new 2>&1 && mv $$out/result.txt.new $$out/result.txt & \
	done; wait; \
	fail=0; k=1; while [ $$k -le $$cn ]; do cat build/scrub/$$k/result.txt; grep -q '^FAIL' build/scrub/$$k/result.txt && fail=1; k=$$((k + 1)); done; \
	exit $$fail; }

render: all
	@$(need-toolkit)
	$(TICKR) render $(OUT)

debug: | prebuild $(DEPS)
	@$(call scene-dir,src/main.ts,build/debug,$(DEFINES))
	@echo "$(SCENE) debug build -> scenes/$(SCENE)/build/debug/"

# One test, with arguments and constant overrides, its output shown.
run: | prebuild $(DEPS)
	@test -f "test/$(TEST).ts" || { echo "usage: make run TEST=<test> [ARGS=... DEFINE=...]" >&2; exit 2; }
	@$(call node-program,test/$(TEST).ts,build/test/$(TEST),$(DEFINES))
	@node build/test/$(TEST)/$(TEST).mjs $(ARGS)

# One test scene from tools/, rendered a frame a second for SECS seconds, its frames tiled 2
# across at 2x into one PNG (needs ffmpeg).
SECS     ?= 12
TOOL_OUT  = build/tool/$(TOOL)
tool: | prebuild $(DEPS)
	@test -f "tools/$(TOOL).ts" || { echo "usage: make tool TOOL=<tool> [SECS=... DEFINE=...]" >&2; exit 2; }
	@$(need-toolkit)
	@$(call scene-dir,tools/$(TOOL).ts,$(TOOL_OUT),$(DEFINES))
	@$(TICKR) render $(TOOL_OUT) --steps "render $(SECS) png 1 to frames/" --out tool | grep '^step: render'
	@$(call frames-in-order,$(TOOL_OUT)/dist/tool/frames) | ffmpeg -loglevel error -y -f image2pipe -i - -frames:v 1 \
	  -vf "scale=iw*2:ih*2:flags=neighbor,tile=2x$$(( ($(SECS) + 1) / 2 ))" $(TOOL_OUT)/$(TOOL).png
	@echo "$(SCENE) $(TOOL) -> scenes/$(SCENE)/$(TOOL_OUT)/$(TOOL).png"
