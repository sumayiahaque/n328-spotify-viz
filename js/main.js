const FEATURED_GENRES = [
  "pop",
  "pop-film",
  "k-pop",
  "chill",
  "rock",
  "hip-hop",
  "edm",
  "acoustic"
];

const margin = { top: 36, right: 24, bottom: 54, left: 58 };
const width = 540 - margin.left - margin.right;
const height = 360 - margin.top - margin.bottom;

const scatterSvg = d3
  .select("#scatter-chart")
  .append("svg")
  .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
  .append("g")
  .attr("transform", `translate(${margin.left},${margin.top})`);

const barSvg = d3
  .select("#bar-chart")
  .append("svg")
  .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
  .append("g")
  .attr("transform", `translate(${margin.left},${margin.top})`);

const colorScale = d3.scaleOrdinal().domain(FEATURED_GENRES).range(d3.schemeTableau10);
const tooltip = d3.select("#tooltip");

let allTracks = [];

d3.csv("data/tracks.csv", (d) => {
  const genre = (d.track_genre || "").trim();
  const popularity = +d.popularity;
  const danceability = +d.danceability;
  const energy = +d.energy;

  if (
    !FEATURED_GENRES.includes(genre) ||
    Number.isNaN(popularity) ||
    Number.isNaN(danceability) ||
    Number.isNaN(energy)
  ) {
    return null;
  }

  return {
    track_name: d.track_name || "Unknown Track",
    artists: d.artists || "Unknown Artist",
    track_genre: genre,
    popularity,
    danceability,
    energy
  };
}).then((data) => {
  const grouped = d3.group(data, (d) => d.track_genre);
  allTracks = [];
  grouped.forEach((rows) => {
    allTracks.push(...rows.slice(0, 150));
  });

  populateGenreDropdown();
  bindControls();
  updateCharts();
});

function populateGenreDropdown() {
  const select = d3.select("#genre-select");
  FEATURED_GENRES.forEach((g) => {
    select.append("option").attr("value", g).text(g);
  });
}

function bindControls() {
  d3.select("#metric-select").on("change", updateCharts);
  d3.select("#genre-select").on("change", updateCharts);
  d3.select("#pop-range").on("input", function () {
    d3.select("#pop-value").text(this.value);
    updateCharts();
  });
}

function updateCharts() {
  const metric = d3.select("#metric-select").property("value");
  const selectedGenre = d3.select("#genre-select").property("value");
  const minPop = +d3.select("#pop-range").property("value");

  const filtered = allTracks.filter(
    (d) => d.popularity >= minPop && (selectedGenre === "ALL" || d.track_genre === selectedGenre)
  );

  renderScatter(filtered, metric);
  renderBar(filtered, selectedGenre);
}

function renderLegend(svg) {
  const legend = svg.append("g").attr("transform", "translate(0, -24)");
  const itemWidth = width / FEATURED_GENRES.length;

  FEATURED_GENRES.forEach((genre, i) => {
    const g = legend.append("g").attr("transform", `translate(${i * itemWidth}, 0)`);

    g.append("circle")
      .attr("cx", 4)
      .attr("cy", 4)
      .attr("r", 4)
      .attr("fill", colorScale(genre));

    g.append("text")
      .attr("x", 11)
      .attr("y", 7)
      .attr("font-size", "9.5px")
      .attr("fill", "#334155")
      .text(genre);
  });
}

function renderScatter(data, metric) {
  scatterSvg.selectAll("*").remove();
  renderLegend(scatterSvg);

  const xScale = d3.scaleLinear().domain([0, 1]).range([0, width]).nice();
  const yScale = d3.scaleLinear().domain([0, 100]).range([height, 0]).nice();

  scatterSvg
    .append("g")
    .attr("transform", `translate(0,${height})`)
    .call(d3.axisBottom(xScale));

  scatterSvg.append("g").call(d3.axisLeft(yScale));

  scatterSvg
    .append("text")
    .attr("x", width / 2)
    .attr("y", height + 40)
    .attr("text-anchor", "middle")
    .attr("font-size", "12px")
    .text(metric === "danceability" ? "Danceability (0–1)" : "Energy (0–1)");

  scatterSvg
    .append("text")
    .attr("transform", "rotate(-90)")
    .attr("x", -height / 2)
    .attr("y", -42)
    .attr("text-anchor", "middle")
    .attr("font-size", "12px")
    .text("Popularity (0–100)");

  scatterSvg
    .selectAll("circle.track-dot")
    .data(data)
    .join("circle")
    .attr("class", "track-dot")
    .attr("cx", (d) => xScale(d[metric]))
    .attr("cy", (d) => yScale(d.popularity))
    .attr("r", 3.5)
    .attr("fill", (d) => colorScale(d.track_genre))
    .attr("fill-opacity", 0.7)
    .on("mouseover", function (event, d) {
      d3.select(this).attr("r", 6.5).attr("fill-opacity", 1).attr("stroke", "#0f172a");
      tooltip
        .property("hidden", false)
        .style("left", `${event.clientX + 12}px`)
        .style("top", `${event.clientY + 12}px`)
        .html(
          `<strong>${d.track_name}</strong><br/>
           Artist: ${d.artists}<br/>
           Genre: ${d.track_genre}<br/>
           Popularity: ${d.popularity} | Dance: ${d.danceability.toFixed(2)} | Energy: ${d.energy.toFixed(2)}`
        );
    })
    .on("mouseout", function () {
      d3.select(this).attr("r", 3.5).attr("fill-opacity", 0.7).attr("stroke", "none");
      tooltip.property("hidden", true);
    });
}

function renderBar(data, selectedGenre) {
  barSvg.selectAll("*").remove();

  const summary = Array.from(
    d3.rollup(
      data,
      (v) => d3.mean(v, (d) => d.popularity),
      (d) => d.track_genre
    ),
    ([genre, avgPop]) => ({ genre, avgPop })
  ).sort((a, b) => d3.descending(a.avgPop, b.avgPop));

  const xScale = d3
    .scaleBand()
    .domain(summary.map((d) => d.genre))
    .range([0, width])
    .padding(0.22);

  const yScale = d3.scaleLinear().domain([0, 100]).range([height, 0]).nice();

  barSvg
    .append("g")
    .attr("transform", `translate(0,${height})`)
    .call(d3.axisBottom(xScale))
    .selectAll("text")
    .attr("transform", "rotate(-25)")
    .style("text-anchor", "end");

  barSvg.append("g").call(d3.axisLeft(yScale));

  barSvg
    .append("text")
    .attr("transform", "rotate(-90)")
    .attr("x", -height / 2)
    .attr("y", -42)
    .attr("text-anchor", "middle")
    .attr("font-size", "12px")
    .text("Average Popularity (0–100)");

  barSvg
    .selectAll("rect")
    .data(summary)
    .join("rect")
    .attr("x", (d) => xScale(d.genre))
    .attr("y", (d) => yScale(d.avgPop))
    .attr("width", xScale.bandwidth())
    .attr("height", (d) => Math.max(0, height - yScale(d.avgPop)))
    .attr("fill", (d) => colorScale(d.genre))
    .style("cursor", "pointer")
    .on("mouseover", function (event, d) {
      d3.select(this).attr("opacity", 0.85);
      tooltip
        .property("hidden", false)
        .style("left", `${event.clientX + 12}px`)
        .style("top", `${event.clientY + 12}px`)
        .html(
          `<strong>Genre: ${d.genre}</strong><br/>
           Avg Popularity: ${d.avgPop.toFixed(1)}<br/>
           <em>Click bar to ${selectedGenre === d.genre ? "reset filter" : "filter genre"}</em>`
        );
    })
    .on("mouseout", function () {
      d3.select(this).attr("opacity", 1);
      tooltip.property("hidden", true);
    })
    .on("click", function (event, d) {
      tooltip.property("hidden", true);
      const current = d3.select("#genre-select").property("value");
      d3.select("#genre-select").property("value", current === d.genre ? "ALL" : d.genre);
      updateCharts();
    });
}
