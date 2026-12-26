# trailcheck

The starting point for building a five-seat coding harness. This version includes only the hiking app, local sample data and its eight tests. Use Node.js 22 or newer. No package installation is needed.

```bash
npm test
node bin/trailcheck.js --feed fixtures/conditions-storm.json fixtures/*.gpx
```

The report uses trail surface and weather data as inputs. The existing status rules cover park closures and steep slopes. Your task will be to add rain closures.
