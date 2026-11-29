#!/bin/bash
ps -eo rss=,pid=,args= | awk -v u="$1" 'index($0, u) && $0 ~ ("--type=" "renderer") {print $1, $2}' | sort -nr | head -1 | awk '{print $2}'
