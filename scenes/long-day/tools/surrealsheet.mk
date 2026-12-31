# The designers' sheet for Otherwise's buildings (tools/surrealsheet.ts), run from scenes/long-day:
#   make -f tools/surrealsheet.mk surrealsheet TYPES=<type>,... [EACH=2] [LOOK=std|close|high|far|back|edge|road|time|row|street] [AT=<s>] [SURREALSHEET_OUT=build/<yours>]
include Makefile
SURREALSHEET_OUT ?= build/surrealsheet
AT ?= 0
surrealsheet: EACH := $(if $(filter command line,$(origin EACH)),$(EACH),2)
surrealsheet: STILLS = $(if $(filter row street,$(LOOK)),4,$(shell expr $(EACH) \* $(words $(subst $(comma), ,$(TYPES)))))
.PHONY: surrealsheet
surrealsheet: | prebuild $(DEPS)
	@test -n "$(TYPES)" || { echo "usage: make -f tools/surrealsheet.mk surrealsheet TYPES=<type>,... [EACH=2] [LOOK=std|close|high|far|back|edge|road|time|row|street] [AT=<s>] [SURREALSHEET_OUT=build/<yours>]" >&2; exit 2; }
	@$(need-toolkit)
	@rm -rf $(SURREALSHEET_OUT) && mkdir -p $(SURREALSHEET_OUT)/tool
	@$(call node-program,tools/buildingsheet.ts,$(SURREALSHEET_OUT)/tool)
	@$(call scene-dir,tools/surrealsheet.ts,$(SURREALSHEET_OUT)/scene,--define 'OS_TYPES=$(TYPES)' --define OS_EACH=$(EACH) --define OS_LOOK=$(LOOK) --define OS_AT=$(AT) $(DEFINES))
	@$(TICKR) render $(SURREALSHEET_OUT)/scene --steps "timeout none; render $(STILLS) png 1 to frames/" --out buildings > $(SURREALSHEET_OUT)/log.txt 2>&1 || true
	@node $(SURREALSHEET_OUT)/tool/buildingsheet.mjs $(SURREALSHEET_OUT)/log.txt $(SURREALSHEET_OUT)/scene/dist/buildings/frames $(SURREALSHEET_OUT)

# The coplanar test (test/coplanar.ts) on Otherwise's types alone, which finds faces that would flicker because they share a plane:
#   make -f tools/surrealsheet.mk surrealflat [ARGS="<type>,... [<gap in m>]"]
.PHONY: surrealflat
surrealflat: | prebuild $(DEPS)
	@mkdir -p build/surrealflat && node tools/surrealflat.mjs build/surrealflat/coplanar.ts
	@$(call node-program,build/surrealflat/coplanar.ts,build/surrealflat/out)
	@node build/surrealflat/out/coplanar.mjs $(ARGS)
