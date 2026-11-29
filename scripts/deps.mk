# The npm dev dependencies, installed at the repo's root when package-lock.json changes. Included
# by the top-level Makefile and by scene.mk, each having set ROOT to the repo's root.
BIN  := $(ROOT)/node_modules/.bin
DEPS := $(ROOT)/node_modules/.package-lock.json

$(DEPS): $(ROOT)/package-lock.json
	cd $(ROOT) && npm ci
	@touch $@
