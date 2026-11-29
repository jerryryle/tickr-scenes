# Build every tickr scene in scenes/. Each scene has a Makefile of its own (scenes/<scene>/Makefile,
# built on scripts/scene.mk) that builds it into its own git-ignored build/; this one runs the
# targets every scene's Makefile has, on every scene or on one:
#
#   make                       build every scene
#   make long-day              build one scene
#   make check                 type-check, load-test and test every scene (+ tickr-scene check),
#                              and type-check scripts/
#   make check-long-day        the same, one scene
#   make test                  run every scene's tests
#   make test-long-day         the same, one scene
#   make clean                 remove every scene's build/
#   make clean-long-day        the same, one scene
#   make distclean             also remove node_modules/
#   make list                  list the scenes
#
# A scene's other targets (render, debug, run, tool and any of its own) run in its folder, as
# `make -C scenes/<scene> <target>`; scripts/scene.mk and the scene's Makefile list them.

ROOT := $(CURDIR)
include scripts/deps.mk
.DEFAULT_GOAL := all

SCENES := $(patsubst scenes/%/Makefile,%,$(wildcard scenes/*/Makefile))
SUBMAKE = $(MAKE) --no-print-directory -C scenes/$(1) $(2)

.PHONY: all check test clean distclean list $(SCENES) \
        $(addprefix check-,$(SCENES)) $(addprefix test-,$(SCENES)) $(addprefix clean-,$(SCENES))

all: $(SCENES)
check: $(addprefix check-,$(SCENES))
	@$(BIN)/tsc -p tsconfig.json && echo "ok   scripts"
test: $(addprefix test-,$(SCENES))
clean: $(addprefix clean-,$(SCENES))
distclean: clean
	rm -rf node_modules

list:
	@echo $(SCENES)

# (The dependencies are installed here first, so scenes built side by side don't each install them.)
$(SCENES): | $(DEPS)
	@$(call SUBMAKE,$@,all)
$(addprefix check-,$(SCENES)): check-%: | $(DEPS)
	@$(call SUBMAKE,$*,check)
$(addprefix test-,$(SCENES)): test-%: | $(DEPS)
	@$(call SUBMAKE,$*,test)
$(addprefix clean-,$(SCENES)): clean-%:
	@$(call SUBMAKE,$*,clean)
