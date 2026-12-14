#!/bin/bash
cd /home/user/claude-devcontainer/investigations/2026-12-14-loculus-mobile-sweep/04-sequence-details
for dev in pixel7 iphone13 android360; do
  node measure.js $dev zika1 https://pathoplexus.org/seq/PP_0081VV4.3
  node measure.js $dev zika2 https://pathoplexus.org/seq/PP_0080F27.1
  node measure.js $dev cchf https://pathoplexus.org/seq/PP_000PTZV.3
  node measure.js $dev mpox https://pathoplexus.org/seq/PP_000SPJP.1
done
echo ALLDONE
