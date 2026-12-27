# Long Day's build: the targets every scene has (../../scripts/scene.mk, which lists them), and
# Long Day's own below, all run in this folder:
#
#   make stage [STAGE="reefer frozen drop door=0.2" VIEW=quarter FROM=0 SECS=12 SPEED=1]
#                              one stop staged on its own, its crew filmed from a fixed camera, to
#                              build/stage/stage.mp4 in seconds (tools/stage.ts)
#   make crest [CREST_SECS=14] [CREST_HILL=1]
#                              film a truck driving over a country road's hill from the side, to
#                              build/crest/crest.mp4 (tools/crest.ts); with CREST_HILL=1, a
#                              tractor-trailer up Alder Rise, Millbrook's steepest street, instead
#   make shot RUN='scenario=mattress-drop view=crewQ' [SECS=12 VIDEO=1 SHOT_OUT=build/shot]
#                              a test render of a run spec (tools/run.ts, tools/run/spec.ts): a
#                              frame a second tiled into build/shot/shot.png, or with VIDEO=1 a
#                              clip at 10 frames a second, build/shot/shot.mp4; its log in
#                              build/shot/log.txt
#   make replay LINE='<the board log's "Long Day: seed ..." line>' AT=19:40 [BEFORE=30 AFTER=60 SCENARIO=<name> NO_HOUR=1]
#                              a moment a board showed, reproduced: the visit it falls in, found
#                              headless, rendered round the moment to build/replay/replay.mp4
#                              (tools/replay.ts); with SCENARIO, also written as a scenario entry
#                              to build/replay/scenario.txt
#   make capture [SCENARIO=<name> RECIPE='<JSON>']
#                              pin a scenario's start frame, or recapture every pinned one, into
#                              src/pinned.ts (tools/capture.ts); RECIPE for a first pin
#   make citymap [CITIES="<city id> ..." DEFINE=...]
#                              draw the street graphs of catalogue cities (every one by default),
#                              top down, to build/citymap/<city id>.png (needs ffmpeg)
#   make draft ARGS="<style> [candidates]"
#                              draft five new city files of a style into src/city-<style>/
#                              (tools/draftcities.ts)
#   make draftroads [ARGS="<road id> ..."]
#                              draft the roads' maps into src/roads/ (tools/draftroads.ts)
#   make relot ARGS="<city id> ..." [SITES=1]
#                              write a catalogue city's lotted blocks' contents afresh from the rules
#                              into its contents file (tools/relot.ts); with SITES=1, only the blocks
#                              whose listed site the rules no longer place; then clearstops and tractorturns
#   make storybrooklots        name the building on each of Storybrook's lots from its history, into its
#                              contents file (tools/storybrooklots.ts); then clearstops and tractorturns
#   make redoor ARGS="<city id> ..." [DRY=1]
#                              redraw the blocks whose kerb facility lacks a front door, under other
#                              seeds, until each has one (tools/redoor.ts); then clearstops and tractorturns
#   make clearstops [ARGS="<city id> ..."] [DOORS=1]
#                              move the pavements' furniture, trees and lamps out of every kerb
#                              stop's work area and from before the buildings' doors in the
#                              catalogue cities' files (tools/clearstops.ts);
#                              with DOORS=1, redraft the facilities' doors from their buildings instead
#   make tractorturns [ARGS="<city id> ..."]
#                              write the moves a tractor-trailer never takes into the catalogue
#                              cities' files (tools/tractorturns.ts)
#   make housepaths [ARGS="<city id> ..."]
#                              write the houses' paths to the pavement into the catalogue cities'
#                              contents files (tools/housepaths.ts)
#   make vicjunctions [ARGS="<city id> ..."]
#                              decide which of a Victorian city's junctions keep semaphores, have
#                              a constable or are all-way stops, into its file (tools/vicjunctions.ts)
#   make hilldraft [WRITE=1] [ARGS="--check"]
#                              draw Millbrook, a hill town, from tools/hilldraft.ts's spec into
#                              build/hilldraft/draft/, or with WRITE=1 over its files in src_world/;
#                              it writes its report to build/hilldraft/hilldraft-brick-millbrook.txt.
#                              It runs only the drafting tool: after WRITE=1, run make redoor, make clearstops
#                              with and without DOORS=1, and make tractorturns. --check runs its
#                              refusal checks on the catalogue's Millbrook instead.
#   make ravensdraft [WRITE=1] [ARGS="--check"]
#                              the same for Ravensgate, the Victorian hill town, from
#                              tools/ravensdraft.ts, into build/ravensdraft/; after WRITE=1, run make
#                              vicjunctions first, then the same tools as for Millbrook.
#   make gulchdraft [WRITE=1] [ARGS="--check"]
#                              the same for Dry Gulch, the desert hill town, from tools/gulchdraft.ts,
#                              into build/gulchdraft/; after WRITE=1, run the same tools as for Millbrook.
#   make ferrydraft [WRITE=1] [ARGS="--check"]
#                              the same for Ferryport, the port hill town, from tools/ferrydraft.ts,
#                              into build/ferrydraft/; after WRITE=1, run the same tools as for Millbrook.
#   make cedardraft [WRITE=1] [ARGS="--check"]
#                              the same for Cedar Junction, the main-street hill town, from
#                              tools/cedardraft.ts, into build/cedardraft/; after WRITE=1, run the same
#                              tools as for Millbrook.
#   make mapledraft [WRITE=1] [ARGS="--check"]
#                              the same for Maple Falls, the main-street town on a waterfall, from
#                              tools/mapledraft.ts, into build/mapledraft/; after WRITE=1, run the same
#                              tools as for Millbrook.
#   make baydraft [WRITE=1] [ARGS="--check"]
#                              the same for Twin Peaks Bay, the coastal town on two peaks, from
#                              tools/baydraft.ts, into build/baydraft/; after WRITE=1, run the same
#                              tools as for Millbrook.
#   make brickdraft [WRITE=1] [ARGS="--check"]
#                              the same for Brickport, the brick town in a river gorge, from
#                              tools/brickdraft.ts, into build/brickdraft/; after WRITE=1, run the same
#                              tools as for Millbrook.
#   make rockdraft [WRITE=1] [ARGS="--check"]
#                              the same for Red Rock, the desert town among red buttes, from
#                              tools/rockdraft.ts, into build/rockdraft/; after WRITE=1, run the same
#                              tools as for Millbrook.
#   make willowdraft [WRITE=1] [ARGS="--check"]
#                              the same for Willow Creek, the main-street town round a creek, from
#                              tools/willowdraft.ts, into build/willowdraft/; after WRITE=1, run the same
#                              tools as for Millbrook.
#   make cliffdraft [WRITE=1] [ARGS="--check"]
#                              the same for Seacliff, the coastal town on sea cliffs, from
#                              tools/cliffdraft.ts, into build/cliffdraft/; after WRITE=1, run the same
#                              tools as for Millbrook.
#   make dress CITY=<city id>  write a city's files from its stock files and its dressing script,
#                              tools/dress/<city id>.ts, repainted from its look (tools/dress/kit.ts);
#                              then clearstops and tractorturns for that city
#   make glance CITY=<city id> [N=24 GLANCE_OUT=build/glance/<city id>]
#                              what a glance at a city shows: N moments of its visits by day, dusk and
#                              night, tiled with labels into sheet.png, with the triangles and draw
#                              calls of each and what of the city's own is large enough to read, against the
#                              city's baseline (tools/glance.ts); BASELINE=1 saves the peaks as its baseline
#   make parkedcull            work out which triangles of a parked car can be seen, after a car's model
#                              changes, into src/parkedcull.ts (tools/parkedcull.ts)
#   make flatsame [ARGS="[--write] <file>"]
#                              hash every format-1 city's chunks, kerb doors and three journeys and
#                              compare them with a baseline, by default build/hill/baseline/flatsame.json;
#                              with --write, write the baseline instead (tools/flatsame.ts)
#   make draftworld [ARGS="<seed>"]
#                              draft the world graph's roads into src/world-roads.ts
#                              (tools/draftworld.ts)
#   make maps [ARGS="<city id> ..."]
#                              write each catalogue city's layered SVG map into
#                              build/world/maps/ again (tools/maps.ts), TEST_JOBS at a time; a build
#                              draws them whenever it packs a new world

include ../../scripts/scene.mk

# The scrub check (scene.mk scrub) builds tools/run.ts with each line of scrub.txt as its run spec,
# and renders it with the clock its scenario sets (tools/runargs.ts).
SCRUB_ENTRY = tools/run.ts
SCRUB_PREP  = $(call node-program,tools/runargs.ts,build/scrub/runargs)
SCRUB_ARGS  = node build/scrub/runargs/runargs.mjs

.PHONY: buildings clearsigns dress glance parkedcull view stage crest shot replay capture citymap draft hilldraft ravensdraft gulchdraft ferrydraft cedardraft mapledraft baydraft brickdraft rockdraft willowdraft cliffdraft flatsame draftworld draftroads relot streets storybrooklots redoor restyle clearstops tractorturns housepaths vicjunctions maps fizztown

# each-id runs a tool once for each id, in a process of its own: the ids given, or those the tool
# lists with --list. The list is written to a file first, so a tool that fails to list fails the
# recipe.
# $(call each-id,tool.mjs,ids,xargs options,arguments after the id)
each-id = { if [ -n "$(2)" ]; then printf '%s\n' $(2); else node $(1) --list; fi; } > $(dir $(1))ids.txt && \
  xargs $(3) -I{} node $(1) {} $(4) < $(dir $(1))ids.txt

# The drafting tool (tools/draftcities.ts), run with its arguments, its output shown; each style
# builds into a folder of its own, so two styles can be drafted at once.
draft: | prebuild $(DEPS)
	@test -n "$(ARGS)" || { echo "usage: make draft ARGS='<style> [candidates]'" >&2; exit 2; }
	@$(call node-program,tools/draftcities.ts,build/draft-$(firstword $(ARGS)),$(DEFINES))
	@node build/draft-$(firstword $(ARGS))/draftcities.mjs $(ARGS)

# Millbrook drawn from its spec (tools/hilldraft.ts), into build/hilldraft/draft/ or with WRITE=1 into
# src_world/.
hilldraft: | prebuild $(DEPS)
	@$(call node-program,tools/hilldraft.ts,build/hilldraft)
	@node build/hilldraft/hilldraft.mjs $(if $(WRITE),--write) $(ARGS)
# Ravensgate drawn from its spec (tools/ravensdraft.ts), into build/ravensdraft/draft/ or with WRITE=1
# into src_world/.
ravensdraft: | prebuild $(DEPS)
	@$(call node-program,tools/ravensdraft.ts,build/ravensdraft)
	@node build/ravensdraft/ravensdraft.mjs $(if $(WRITE),--write) $(ARGS)
# Dry Gulch drawn from its spec (tools/gulchdraft.ts), into build/gulchdraft/draft/ or with WRITE=1
# over its files in src_world/.
gulchdraft: | prebuild $(DEPS)
	@$(call node-program,tools/gulchdraft.ts,build/gulchdraft)
	@node build/gulchdraft/gulchdraft.mjs $(if $(WRITE),--write) $(ARGS)
# Ferryport drawn from its spec (tools/ferrydraft.ts), into build/ferrydraft/draft/ or with WRITE=1
# over its files in src_world/, as hilldraft does for Millbrook.
ferrydraft: | prebuild $(DEPS)
	@$(call node-program,tools/ferrydraft.ts,build/ferrydraft)
	@node build/ferrydraft/ferrydraft.mjs $(if $(WRITE),--write) $(ARGS)
# Cedar Junction drawn from its spec (tools/cedardraft.ts), into build/cedardraft/draft/ or with
# WRITE=1 over its files in src_world/.
cedardraft: | prebuild $(DEPS)
	@$(call node-program,tools/cedardraft.ts,build/cedardraft)
	@node build/cedardraft/cedardraft.mjs $(if $(WRITE),--write) $(ARGS)

mapledraft: | prebuild $(DEPS)
	@$(call node-program,tools/mapledraft.ts,build/mapledraft)
	@node build/mapledraft/mapledraft.mjs $(if $(WRITE),--write) $(ARGS)
# Twin Peaks Bay drawn from its spec (tools/baydraft.ts), into build/baydraft/draft/ or with
# WRITE=1 over its files in src_world/, as hilldraft does for Millbrook.
baydraft: | prebuild $(DEPS)
	@$(call node-program,tools/baydraft.ts,build/baydraft)
	@node build/baydraft/baydraft.mjs $(if $(WRITE),--write) $(ARGS)
# Brickport drawn from its spec (tools/brickdraft.ts), into build/brickdraft/draft/ or with WRITE=1
# over its files in src_world/, as hilldraft does for Millbrook.
brickdraft: | prebuild $(DEPS)
	@$(call node-program,tools/brickdraft.ts,build/brickdraft)
	@node build/brickdraft/brickdraft.mjs $(if $(WRITE),--write) $(ARGS)

# Willow Creek drawn from its spec (tools/willowdraft.ts), into build/willowdraft/draft/ or with WRITE=1
# over its files in src_world/, as hilldraft does for Millbrook.
willowdraft: | prebuild $(DEPS)
	@$(call node-program,tools/willowdraft.ts,build/willowdraft)
	@node build/willowdraft/willowdraft.mjs $(if $(WRITE),--write) $(ARGS)
# Seacliff drawn from its spec (tools/cliffdraft.ts), into build/cliffdraft/draft/ or with WRITE=1
# over its files in src_world/, as hilldraft does for Millbrook.
cliffdraft: | prebuild $(DEPS)
	@$(call node-program,tools/cliffdraft.ts,build/cliffdraft)
	@node build/cliffdraft/cliffdraft.mjs $(if $(WRITE),--write) $(ARGS)

# Red Rock drawn from its spec (tools/rockdraft.ts), into build/rockdraft/draft/ or with WRITE=1 over
# its files in src_world/, as hilldraft does for Millbrook.
rockdraft: | prebuild $(DEPS)
	@$(call node-program,tools/rockdraft.ts,build/rockdraft)
	@node build/rockdraft/rockdraft.mjs $(if $(WRITE),--write) $(ARGS)

# A city's own dressing (tools/dress/<city id>.ts), over its stock files.
dress: | prebuild $(DEPS)
	@test -f "tools/dress/$(CITY).ts" || { echo "usage: make dress CITY=<city id> (one of: $$(ls tools/dress | sed -n 's/^\(.*-.*\)\.ts$$/\1/p' | tr '\n' ' '))" >&2; exit 2; }
	@$(call node-program,tools/dress/$(CITY).ts,build/dress/$(CITY))
	@node build/dress/$(CITY)/$(CITY).mjs

# Which triangles of a parked car can be seen (tools/parkedcull.ts), into src/parkedcull.ts.
parkedcull: | $(DEPS)
	@$(call node-program,tools/parkedcull.ts,build/parkedcull)
	@node build/parkedcull/parkedcull.mjs

# What a glance at a city shows (tools/glance.ts). The test scene is built once, with a marker for the
# run spec, which each of its renders fills in.
N ?= 24
GLANCE_OUT  ?= build/glance/$(CITY)
GLANCE_BASE ?= build/glance/baseline
glance: | prebuild $(DEPS)
	@test -n "$(CITY)" || { echo "usage: make glance CITY=<city id> [N=24 BASELINE=1 GLANCE_OUT=...]" >&2; exit 2; }
	@$(need-toolkit)
	@mkdir -p $(GLANCE_OUT).tool
	@$(call node-program,tools/glance.ts,$(GLANCE_OUT).tool)
	@printf 'RUN_SPEC=GLANCE_SPEC\n' > $(GLANCE_OUT).tool/defines.txt
	@$(call scene-dir,tools/run.ts,$(GLANCE_OUT).tool/scene,--define-file $(GLANCE_OUT).tool/defines.txt)
	@PATH="$(TICKR_HOME)/node/bin:$$PATH" TICKR_BIN="$(TICKR_BIN)" node $(GLANCE_OUT).tool/glance.mjs $(CITY) $(N) $(GLANCE_OUT) $(GLANCE_OUT).tool/scene $(GLANCE_BASE) $(if $(filter 1,$(BASELINE)),save)

# The director's camera in render logs (tools/run/camstats.ts), run with its arguments.
camstats: | prebuild $(DEPS)
	@$(call node-program,tools/run/camstats.ts,build/camstats)
	@node build/camstats/camstats.mjs $(ARGS)

# The format-1 comparison (tools/flatsame.ts), run with its arguments.
flatsame: | prebuild $(DEPS)
	@$(call node-program,tools/flatsame.ts,build/flatsame)
	@node build/flatsame/flatsame.mjs $(ARGS)

# The world graph's drafting tool (tools/draftworld.ts).
draftworld: | prebuild $(DEPS)
	@$(call node-program,tools/draftworld.ts,build/draftworld)
	@node build/draftworld/draftworld.mjs $(ARGS)

# The road maps' drafting tool (tools/draftroads.ts): each road in a process of its own,
# TEST_JOBS at a time (ARGS names the roads to draft again, else those with no map yet), then the
# road list rewritten without its drafting lengths, each road's length then being its map's.
draftroads: | prebuild $(DEPS)
	@$(call node-program,tools/draftroads.ts,build/draftroads)
	@$(call each-id,build/draftroads/draftroads.mjs,$(ARGS),-P $(TEST_JOBS))
	@node build/draftroads/draftroads.mjs --world

# This target keeps every kerb stop's pavement clear (tools/clearstops.ts). It moves the furniture,
# street trees, lamps and bunting poles in a stop's work area or before a building's door along their pavements and writes them
# into each catalogue city's files; with DOORS=1, it redrafts the facilities' doors from their
# buildings instead. Run the two in turn until neither changes anything, then tractorturns.
clearstops: | prebuild $(DEPS)
	@$(call node-program,tools/clearstops.ts,build/clearstops)
	@$(call each-id,build/clearstops/clearstops.mjs,$(ARGS),-P $(TEST_JOBS),$(if $(DOORS),--doors))

# This target slides every hanging blade sign that stands in an awning, a tree or a door's way to a clear
# place along its side, in each catalogue city's contents file (tools/clearsigns.ts). Run it after a
# change to what a building puts over the pavement, and before clearstops.
clearsigns: | prebuild $(DEPS)
	@$(call node-program,tools/clearsigns.ts,build/clearsigns)
	@$(call each-id,build/clearsigns/clearsigns.mjs,$(ARGS),-P $(TEST_JOBS),$(if $(DRY),--dry))

# A catalogue city's blocks whose kerb facility lacks a front door, redrawn by the rules under
# other seeds until each has one (tools/redoor.ts), each city named in ARGS in a process of its own.
redoor: | prebuild $(DEPS)
	@$(call node-program,tools/redoor.ts,build/redoor)
	@$(call each-id,build/redoor/redoor.mjs,$(ARGS),-P $(TEST_JOBS),$(if $(DRY),--dry))

# A catalogue city's lotted blocks relotted from the rules (tools/relot.ts), each city named in
# ARGS in a process of its own, TEST_JOBS at a time.
relot: | prebuild $(DEPS)
	@test -n "$(ARGS)" || { echo "usage: make relot ARGS='<city id> ...'" >&2; exit 2; }
	@$(call node-program,tools/relot.ts,build/relot)
	@printf '%s\n' $(ARGS) | xargs -P $(TEST_JOBS) -I{} node build/relot/relot.mjs {} $(if $(SITES),--sites)

# A catalogue city's street fronts built from their history (tools/streets.ts), each city named in
# ARGS in a process of its own, TEST_JOBS at a time.
streets: | prebuild $(DEPS)
	@test -n "$(ARGS)" || { echo "usage: make streets ARGS='<city id> ...'" >&2; exit 2; }
	@$(call node-program,tools/streets.ts,build/streets)
	@printf '%s\n' $(ARGS) | xargs -P $(TEST_JOBS) -I{} node build/streets/streets.mjs {}

# The building on each of Storybrook's lots, named from the town's history (tools/storybrooklots.ts).
storybrooklots: | prebuild $(DEPS)
	@$(call node-program,tools/storybrooklots.ts,build/storybrooklots)
	@node build/storybrooklots/storybrooklots.mjs

# Fizzlebury's buildings put on its lots by its history (tools/fizztown.ts).
fizztown: | prebuild $(DEPS)
	@$(call node-program,tools/fizztown.ts,build/fizztown)
	@node build/fizztown/fizztown.mjs

# A new city of another style drafted on a catalogue city's street plan (tools/restyle.ts).
restyle: | prebuild $(DEPS)
	@test -n "$(ARGS)" || { echo "usage: make restyle ARGS='<city id> <style> <name>'" >&2; exit 2; }
	@$(call node-program,tools/restyle.ts,build/restyle)
	@node build/restyle/restyle.mjs $(ARGS)

# The moves a tractor-trailer never takes (tools/tractorturns.ts), written into each catalogue
# city's file, each city in a process of its own, TEST_JOBS at a time; ARGS names the cities, all
# of them by default.
tractorturns: | prebuild $(DEPS)
	@$(call node-program,tools/tractorturns.ts,build/tractorturns)
	@$(call each-id,build/tractorturns/tractorturns.mjs,$(ARGS),-P $(TEST_JOBS))

# The houses' paths to the pavement (tools/housepaths.ts), written into each catalogue city's
# contents file, each city in a process of its own, TEST_JOBS at a time; ARGS names the cities, all
# of them by default.
housepaths: | prebuild $(DEPS)
	@$(call node-program,tools/housepaths.ts,build/housepaths)
	@$(call each-id,build/housepaths/housepaths.mjs,$(ARGS),-P $(TEST_JOBS))

# How each Victorian catalogue city's junctions are controlled (tools/vicjunctions.ts), written
# into its city file; ARGS names the cities, all the Victorian ones by default. Run clearstops
# (with and without DOORS=1) and then tractorturns afterwards.
vicjunctions: | prebuild $(DEPS)
	@$(call node-program,tools/vicjunctions.ts,build/vicjunctions)
	@$(call each-id,build/vicjunctions/vicjunctions.mjs,$(ARGS))

# The packer (tools/pack.ts) packs every city and road in src_world/ into build/world/, and the
# maps of them are drawn into build/world/maps/ whenever it writes a new world. The packer runs on
# every build and decides itself whether the world is stale; it leaves world-packed.ts untouched
# when it is not, so the maps' stamp is older than world-packed.ts only after a new world.
PACKED := build/world
# It packs the building designs too, src_world/designs/, into the designs asset beside the world
# (docs/building-tables.md). The scene draws from that. The tests, the tools and make debug draw with
# the designs as they are written, which FIRST loads (../../scripts/scene.mk).
FIRST := src_world/designs/all.ts
# The last step of the build takes the comments, types and spare spaces out of the scene's source.
FINISH := node tools/finish.ts
# The journey and its street life run without drawing anything: make headless
# (../../scripts/scene.mk) keeps them so.
HEADLESS := src/journey.ts src/life.ts
prebuild: build/world/maps/stamp
build/world/world-packed.ts: FORCE | $(DEPS)
	@node --no-warnings tools/pack.ts
build/world/maps/stamp: build/world/world-packed.ts | $(DEPS)
	@$(call node-program,tools/maps.ts,build/maps)
	@$(call draw-maps,)
	@touch $@

# The maps tool (tools/maps.ts, built into build/maps/) draws each city and road named, or all of
# them, each in a process of its own, TEST_JOBS at a time. $(call draw-maps,ids)
draw-maps = { $(call each-id,build/maps/maps.mjs,$(1),-P $(TEST_JOBS)); } > build/maps/log.txt 2>&1 && \
  echo "long-day maps -> scenes/long-day/build/world/maps/ (log: build/maps/log.txt)" || { cat build/maps/log.txt; exit 1; }

# The maps are drawn again after a change to how they are drawn: ARGS names the cities and roads,
# all of them by default.
maps: build/world/world-packed.ts | $(DEPS)
	@$(call node-program,tools/maps.ts,build/maps)
	@$(call draw-maps,$(ARGS))
	@$(if $(ARGS),,touch build/world/maps/stamp)

# clip encodes the stills a render wrote every 0.1 s as a video at 10 frames a second, scaled 3x
# with nearest neighbour. The toolkit's own mp4 output encodes at the scene's 384x128, where
# yuv420p halves the colour of every one-pixel detail. The renders that feed a clip have no
# deadline on a call (`timeout none`), since their first call catches up to where the clip starts.
# A run spec's render log checked for its view's "VIEW" lines (tools/run/views.ts checkSubject):
# when the view's truck left the frame or was hidden, the lines are shown and the render fails
# before its clip or sheet is made. $(call view-check,log file)
view-check = ! grep 'VIEW ' $(1) || { echo "the view lost the truck: see $(1)" >&2; false; }

# $(call clip,frames dir,out.mp4)
clip = $(call frames-in-order,$(1)) | ffmpeg -loglevel error -y -f image2pipe -framerate 10 -i - \
  -vf "scale=1152:384:flags=neighbor" -c:v libx264 -pix_fmt yuv420p -crf 18 $(2)

# One stop staged on its own (tools/stage.ts): its crew filmed from a fixed camera, as a clip at
# 10 frames a second, build/stage/stage.mp4. The quick way to see a chore.
#   make stage STAGE="reefer frozen drop" VIEW=quarter FROM=20 SECS=40 SPEED=1
STAGE ?= box26 boxes drop
VIEW  ?= quarter
FROM  ?= 0
# Long Day's viewer (tools/view.ts): any of its things built by name and filmed, the shots listed
# in VIEW (tools/view/spec.ts), each a still labelled in build/view/view.png, or with VIDEO=1 a
# clip at 10 frames a second labelled shot by shot, build/view/view.mp4. SEASON ("winter/snow")
# sets the season and weather of the drives' cities (tools/view.ts VIEW_SEASON). VIEW_OUT puts it in a folder of
# its own, for renders side by side.
VIDEO ?= 0
VIEW_OUT ?= build/view
view: | prebuild $(DEPS)
	@test -n "$(VIEW)" || { echo "usage: make view VIEW='<shots>' [SEASON=winter/snow] [VIDEO=1] (tools/view/spec.ts)" >&2; exit 2; }
	@$(need-toolkit)
	@rm -rf $(VIEW_OUT) && mkdir -p $(VIEW_OUT)/plan
	@$(call node-program,tools/viewplan.ts,$(VIEW_OUT)/plan)
	@secs=$$(node $(VIEW_OUT)/plan/viewplan.mjs secs '$(VIEW)' $(VIDEO)) && \
	 $(call scene-dir,tools/view.ts,$(VIEW_OUT)/scene,--define 'VIEW_SPEC=$(VIEW)' --define VIEW_VIDEO=$(VIDEO) $(if $(SEASON),--define 'VIEW_SEASON=$(SEASON)') $(DEFINES)) && \
	 $(TICKR) render $(VIEW_OUT)/scene --steps "timeout none; render $$secs png $(if $(filter 1,$(VIDEO)),0.1,1) to frames/" --out view | grep -E '^step: render|rror' || true
	@node $(VIEW_OUT)/plan/viewplan.mjs finish '$(VIEW)' $(VIDEO) $(VIEW_OUT)/scene/dist/view/frames $(VIEW_OUT)

# The building viewer (tools/buildings.ts): a city's own buildings, each alone from its front left, its
# front right and its back, on labelled sheets in build/buildings/<city>/. TYPES names types or single
# buildings (all of them by default), EACH how many of a type, and LOOK is std, close, high or far.
# BUILDINGS_OUT puts the sheets in a folder of its own, for a before and an after.
#   make buildings CITY=port-rainier-bay TYPES=liftedroof,swisscraft EACH=8
TYPES ?= *
EACH  ?= 5
LOOK  ?= std
BUILDINGS_OUT ?= build/buildings/$(CITY)
comma := ,
# (A still for each building: as many as the types named can give, or as 48 types can.)
BUILDINGS_MAX = $(shell expr $(EACH) \* $(if $(filter *,$(TYPES)),48,$(words $(subst $(comma), ,$(TYPES)))))
buildings: | prebuild $(DEPS)
	@test -n "$(CITY)" || { echo "usage: make buildings CITY=<city id> [TYPES=<type or block/side/a0>,...] [EACH=5] [LOOK=std|close|high|far]" >&2; exit 2; }
	@$(need-toolkit)
	@rm -rf $(BUILDINGS_OUT) && mkdir -p $(BUILDINGS_OUT)/tool
	@$(call node-program,tools/buildingsheet.ts,$(BUILDINGS_OUT)/tool)
	@$(call scene-dir,tools/buildings.ts,$(BUILDINGS_OUT)/scene,--define 'BD_CITY=$(CITY)' --define 'BD_TYPES=$(TYPES)' --define BD_EACH=$(EACH) --define BD_LOOK=$(LOOK) $(DEFINES))
	@$(TICKR) render $(BUILDINGS_OUT)/scene --steps "timeout none; render $(BUILDINGS_MAX) png 1 to frames/" --out buildings > $(BUILDINGS_OUT)/log.txt 2>&1 || true
	@node $(BUILDINGS_OUT)/tool/buildingsheet.mjs $(BUILDINGS_OUT)/log.txt $(BUILDINGS_OUT)/scene/dist/buildings/frames $(BUILDINGS_OUT)

SPEED ?= 1
stage: | prebuild $(DEPS)
	@$(need-toolkit)
	@$(call scene-dir,tools/stage.ts,build/stage,--define 'STAGE_SPEC=$(STAGE)' --define STAGE_VIEW=$(VIEW) --define STAGE_FROM=$(FROM) --define STAGE_SPEED=$(SPEED) $(DEFINES))
	@$(TICKR) render build/stage --steps "timeout none; render $(SECS) png 0.1 to frames/" --out stage | grep '^step: render'
	@$(call clip,build/stage/dist/stage/frames,build/stage/stage.mp4)
	@echo "stage $(STAGE) -> scenes/long-day/build/stage/stage.mp4"

# This target films a truck driving over a country road's hill on its own (tools/crest.ts), side
# on, at 10 frames a second, to build/crest/crest.mp4. It shows how the truck's pitch follows
# the road. CREST_HILL=1 films a tractor-trailer up Alder Rise, Millbrook's steepest street, instead.
CREST_SECS ?= 14
crest: | prebuild $(DEPS)
	@$(need-toolkit)
	@$(call scene-dir,tools/crest.ts,build/crest,$(if $(CREST_HILL),--define CREST_HILL=$(CREST_HILL)) $(DEFINES))
	@$(TICKR) render build/crest --steps "timeout none; render $(CREST_SECS) png 0.1 to frames/" --out crest | grep '^step: render'
	@$(call clip,build/crest/dist/crest/frames,build/crest/crest.mp4)
	@echo "crest -> scenes/long-day/build/crest/crest.mp4"

# A test render of a run spec (tools/run.ts): a frame a second for SECS seconds tiled 4 across into
# build/shot/shot.png, or with VIDEO=1 a clip at 10 frames a second, build/shot/shot.mp4. The
# render keeps the scenario's clock (tools/runargs.ts). SHOT_OUT puts it in a folder of its own,
# for renders side by side.
SHOT_OUT ?= build/shot
shot: | prebuild $(DEPS)
	@$(if $(strip $(RUN)),true,{ echo "usage: make shot RUN='<run spec>' [SECS=12 VIDEO=1] (tools/run/spec.ts)" >&2; exit 2; })
	@$(need-toolkit)
	@rm -rf $(SHOT_OUT) && mkdir -p $(SHOT_OUT)/args
	@$(call node-program,tools/runargs.ts,$(SHOT_OUT)/args)
	@printf 'RUN_SPEC=%s\n' '$(RUN)' > $(SHOT_OUT)/defines.txt
	@$(call scene-dir,tools/run.ts,$(SHOT_OUT)/scene,--define-file $(SHOT_OUT)/defines.txt)
	@$(TICKR) render $(SHOT_OUT)/scene --steps "timeout none; render $(SECS) png $(if $(filter 1,$(VIDEO)),0.1,1) to frames/" --out shot \
	  $$(node $(SHOT_OUT)/args/runargs.mjs '$(RUN)') > $(SHOT_OUT)/log.txt 2>&1 || { tail -5 $(SHOT_OUT)/log.txt; exit 1; }
	@grep '^step: render' $(SHOT_OUT)/log.txt
	@$(call view-check,$(SHOT_OUT)/log.txt)
ifeq ($(VIDEO),1)
	@$(call clip,$(SHOT_OUT)/scene/dist/shot/frames,$(SHOT_OUT)/shot.mp4)
	@echo "shot -> scenes/long-day/$(SHOT_OUT)/shot.mp4"
else
	@$(call frames-in-order,$(SHOT_OUT)/scene/dist/shot/frames) | ffmpeg -loglevel error -y -f image2pipe -i - -frames:v 1 \
	  -vf "tile=4x$$(( ($(SECS) + 3) / 4 ))" $(SHOT_OUT)/shot.png
	@echo "shot -> scenes/long-day/$(SHOT_OUT)/shot.png"
endif

# A moment a board showed, reproduced (tools/replay.ts): from the start line in the board's log
# and the board's local time of the moment, the tool finds the visit it falls in, playing the run
# headless, and writes it as a run spec, which tools/run.ts renders round the moment at 10 frames
# a second, to build/replay/replay.mp4. SCENARIO=<name> also writes it as a scenarios.ts entry
# (build/replay/scenario.txt); NO_HOUR=1 leaves the visits' hours out of it.
BEFORE ?= 30
AFTER  ?= 60
replay: | prebuild $(DEPS)
	@test -n "$(LINE)" -a -n "$(AT)" || { echo "usage: make replay LINE='<the board log's start line>' AT=<HH:MM[:SS], 24-hour> [BEFORE=30 AFTER=60 SCENARIO=<name> NO_HOUR=1]" >&2; exit 2; }
	@$(need-toolkit)
	@rm -rf build/replay
	@mkdir -p build/replay/tool
	@$(call node-program,tools/replay.ts,build/replay/tool)
	@node build/replay/tool/replay.mjs $(if $(SCENARIO),--scenario $(SCENARIO)) $(if $(NO_HOUR),--no-hour) '$(LINE)' '$(AT)' $(BEFORE) $(AFTER) build/replay
	@$(call scene-dir,tools/run.ts,build/replay,--define-file build/replay/defines.txt)
	@$(TICKR) render build/replay --steps "timeout none; render $$(cat build/replay/secs.txt) png 0.1 to frames/" --out replay $$(cat build/replay/render-args.txt) > build/replay/log.txt 2>&1 || { tail -5 build/replay/log.txt; exit 1; }
	@grep '^step: render' build/replay/log.txt
	@$(call view-check,build/replay/log.txt)
	@$(call clip,build/replay/dist/replay/frames,build/replay/replay.mp4)
	@echo "replay -> scenes/long-day/build/replay/replay.mp4"

# Pinned start frames (tools/capture.ts): the named scenario's, or with no name every pinned
# scenario's, captured afresh from its recipe into src/pinned.ts. A scenario pinned for the first
# time gives its recipe (src/scenario.ts Recipe) as RECIPE.
capture: | prebuild $(DEPS)
	@mkdir -p build/capture
	@$(call node-program,tools/capture.ts,build/capture)
	@node build/capture/capture.mjs $(SCENARIO) $(if $(RECIPE),'$(RECIPE)')

# Top-down maps of catalogue cities (tools/citymap.ts).
CITIES ?=
citymap: | prebuild $(DEPS)
	@$(call node-program,tools/citymap.ts,build/citymap,$(DEFINES))
	@node build/citymap/citymap.mjs build/citymap $(CITIES)
	@for f in build/citymap/*.ppm; do ffmpeg -loglevel error -y -i $$f $$(dirname $$f)/$$(basename $$f .ppm).png; done
	@echo "long-day city maps -> scenes/long-day/build/citymap/"
