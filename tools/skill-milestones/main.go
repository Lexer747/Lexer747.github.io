// Generates the table rows for the "99s and 200Ms" page, from the same XP snapshots that the timeline uses.
//
// Run from the root of the repo, before the site itself is built:
//
//	go run tools/skill-milestones/main.go
package main

import (
	"cmp"
	"encoding/json"
	"fmt"
	"html"
	"io/fs"
	"log"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"time"
	_ "time/tzdata"
)

const (
	dataDir = "content/pages/osrs-timeline/data/Lexer"
	output  = "content/pages/osrs-timeline/skill-milestones-rows.fragment"

	xp99  = 13_034_431
	xp200 = 200_000_000
)

// levelUp99 matches the screenshot data taken at the moment of a level up, e.g. "Sailing(99) 2025-12-03_21-35-51.json"
var levelUp99 = regexp.MustCompile(`^(\w+)\(99\) (\d{4}-\d{2}-\d{2})_`)

type snapshot struct {
	time time.Time
	xp   map[string]int
}

// milestone is when some XP was first seen, zero valued if it hasn't been reached yet.
type milestone struct {
	date time.Time
	// approx is set when there's at least one whole day missing before the snapshot which first had the XP.
	approx bool
}

type skill struct {
	name              string
	xp                int
	first99, first200 milestone
}

func main() {
	london, err := time.LoadLocation("Europe/London")
	check(err)

	snapshots := []snapshot{}
	exact99s := map[string]time.Time{}
	check(filepath.WalkDir(dataDir, func(path string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() || filepath.Ext(path) != ".json" {
			return err
		}
		if match := levelUp99.FindStringSubmatch(d.Name()); match != nil {
			date, err := time.ParseInLocation(time.DateOnly, match[2], london)
			if err != nil {
				return err
			}
			exact99s[match[1]] = date
		}
		s, err := readSnapshot(path, london)
		if err != nil {
			return fmt.Errorf("%s: %w", path, err)
		}
		snapshots = append(snapshots, s)
		return nil
	}))
	if len(snapshots) == 0 {
		log.Fatalf("no snapshots found in %q", dataDir)
	}
	slices.SortStableFunc(snapshots, func(a, b snapshot) int { return a.time.Compare(b.time) })

	skills := []skill{}
	for name, xp := range snapshots[len(snapshots)-1].xp {
		s := skill{
			name:     name,
			xp:       xp,
			first99:  firstReached(snapshots, name, xp99),
			first200: firstReached(snapshots, name, xp200),
		}
		if date, ok := exact99s[name]; ok {
			s.first99 = milestone{date: date}
		}
		skills = append(skills, s)
	}
	// Oldest 99 first, anything which isn't 99 yet goes at the end.
	slices.SortFunc(skills, func(a, b skill) int {
		if a.first99.date.IsZero() != b.first99.date.IsZero() {
			return b.first99.date.Compare(a.first99.date)
		}
		return cmp.Or(
			strings.Compare(a.first99.date.Format(time.DateOnly), b.first99.date.Format(time.DateOnly)),
			strings.Compare(a.name, b.name),
		)
	})

	rows := strings.Builder{}
	for _, s := range skills {
		fmt.Fprintf(&rows, `<tr class="border-t border-gray-800">
    <th scope="row" class="py-2 pr-4 text-left font-semibold">%s</th>
    <td class="py-2 pr-4 whitespace-nowrap">%s</td>
    <td class="py-2 whitespace-nowrap">%s</td>
</tr>
`, html.EscapeString(s.name), s.first99.cell(s.xp), s.first200.cell(s.xp))
	}
	check(os.WriteFile(output, []byte(rows.String()), 0o644))
}

func readSnapshot(path string, loc *time.Location) (snapshot, error) {
	raw, err := os.ReadFile(path)
	if err != nil {
		return snapshot{}, err
	}
	file := struct {
		Temple struct {
			Data map[string]json.RawMessage `json:"data"`
		} `json:"temple-data"`
	}{}
	if err := json.Unmarshal(raw, &file); err != nil {
		return snapshot{}, err
	}
	data := file.Temple.Data

	// "Date" is when temple last looked at the hiscores, which can be hours before the file was saved. It's in UTC.
	var date string
	if err := json.Unmarshal(data["Date"], &date); err != nil {
		return snapshot{}, fmt.Errorf("bad Date: %w", err)
	}
	t, err := time.Parse(time.DateTime, date)
	if err != nil {
		return snapshot{}, err
	}

	s := snapshot{time: t.In(loc), xp: map[string]int{}}
	for key := range data {
		name, isSkill := strings.CutSuffix(key, "_level")
		if !isSkill || name == "Overall" {
			continue
		}
		var xp float64
		if err := json.Unmarshal(data[name], &xp); err != nil {
			return snapshot{}, fmt.Errorf("bad XP for %s: %w", name, err)
		}
		s.xp[name] = int(xp)
	}
	return s, nil
}

func firstReached(snapshots []snapshot, name string, xp int) milestone {
	i := slices.IndexFunc(snapshots, func(s snapshot) bool { return s.xp[name] >= xp })
	if i == -1 {
		return milestone{}
	}
	reached := snapshots[i].time
	if i == 0 {
		return milestone{date: reached, approx: true}
	}
	dayAfterPrevious := snapshots[i-1].time.AddDate(0, 0, 1).Format(time.DateOnly)
	return milestone{date: reached, approx: dayAfterPrevious < reached.Format(time.DateOnly)}
}

func (m milestone) cell(currentXP int) string {
	if m.date.IsZero() {
		return fmt.Sprintf(`<span class="text-gray-500">%.1fM XP</span>`, float64(currentXP/100_000)/10)
	}
	approx := ""
	if m.approx {
		approx = "~"
	}
	return fmt.Sprintf(`%s<time datetime="%s">%s</time>`, approx, m.date.Format(time.DateOnly), m.date.Format("2 Jan 2006"))
}

func check(err error) {
	if err != nil {
		log.Fatal(err)
	}
}
