# The npm dev dependencies are installed at the repo's root when package-lock.json changes. The
# top-level Makefile and scene.mk include this file, each having set ROOT to the repo's root.
BIN  := $(ROOT)/node_modules/.bin
DEPS := $(ROOT)/node_modules/.package-lock.json

$(DEPS): $(ROOT)/package-lock.json
	cd $(ROOT) && npm ci
	@touch $@
