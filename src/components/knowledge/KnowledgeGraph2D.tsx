import { useRef, useEffect, useCallback, memo } from "react";
import * as d3 from "d3";
import { TopicWithConversations, TopicLink } from "@/lib/knowledgeDb";

interface KnowledgeGraph2DProps {
  topics: TopicWithConversations[];
  links: TopicLink[];
  layout: "force" | "radial";
  centerTopicId: string | null;
  onTopicClick: (topic: TopicWithConversations) => void;
  onTopicHover: (topic: TopicWithConversations | null, event?: MouseEvent) => void;
}

interface SimNode extends d3.SimulationNodeDatum {
  id: string;
  label: string;
  weight: number;
  color: string;
  isCenter: boolean;
  topic: TopicWithConversations;
}

interface SimLink extends d3.SimulationLinkDatum<SimNode> {
  weight: number;
}

function KnowledgeGraph2D({
  topics,
  links,
  layout,
  centerTopicId,
  onTopicClick,
  onTopicHover,
}: KnowledgeGraph2DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const simulationRef = useRef<d3.Simulation<SimNode, SimLink> | null>(null);
  const renderIdRef = useRef(0);
  const hasRenderedRef = useRef(false);
  // Store callbacks in refs to avoid triggering re-renders
  const onTopicClickRef = useRef(onTopicClick);
  const onTopicHoverRef = useRef(onTopicHover);
  onTopicClickRef.current = onTopicClick;
  onTopicHoverRef.current = onTopicHover;

  const render = useCallback(() => {
    if (!svgRef.current || !containerRef.current || topics.length === 0) return;

    const currentId = ++renderIdRef.current;
    const W = containerRef.current.clientWidth;
    const H = containerRef.current.clientHeight;
    if (W <= 10 || H <= 10) return; // Use a small threshold instead of 0

    const svg = d3.select(svgRef.current);
    
    // Always rebuild on data change, but try to preserve simulation state on resize
    // For simplicity and reliability, always do full rebuild
    svg.selectAll("*").remove();

    if (simulationRef.current) {
      simulationRef.current.stop();
      simulationRef.current = null;
    }

    const nodes: SimNode[] = topics.map((t) => ({
      id: t.id,
      label: t.label,
      weight: t.weight,
      color: t.color,
      isCenter: t.id === centerTopicId,
      topic: t,
    }));

    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const simLinks: SimLink[] = links
      .filter((l) => nodeMap.has(l.source) && nodeMap.has(l.target))
      .map((l) => ({
        source: nodeMap.get(l.source)!,
        target: nodeMap.get(l.target)!,
        weight: l.weight,
      }));

    const container = svg.append("g");
    svg.call(
      d3
        .zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.4, 3])
        .on("zoom", (e) => container.attr("transform", e.transform as any))
    );

    // Links
    const linkEls = container
      .append("g")
      .selectAll("line")
      .data(simLinks)
      .join("line")
      .attr("stroke", "hsl(var(--border))")
      .attr("stroke-width", 1)
      .attr("stroke-opacity", 0.5);

    // Nodes
    const nodeEls = container
      .append("g")
      .selectAll<SVGGElement, SimNode>("g")
      .data(nodes)
      .join("g")
      .attr("cursor", "pointer")
      .on("mouseover", function (e, d) {
        e.stopPropagation();
        onTopicHoverRef.current(d.topic, e as any);
      })
      .on("mouseout", function (e, d) {
        e.stopPropagation();
        onTopicHoverRef.current(null);
      })
      .on("click", (e, d) => {
        e.stopPropagation();
        onTopicClickRef.current(d.topic);
        highlightNode(d, nodeEls, linkEls as any);
      })
      .call(
        d3
          .drag<SVGGElement, SimNode>()
          .on("start", (e, d) => {
            if (!e.active) simulationRef.current?.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on("drag", (e, d) => {
            d.fx = e.x;
            d.fy = e.y;
          })
          .on("end", (e, d) => {
            if (!e.active) simulationRef.current?.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          })
      );

    nodeEls
      .append("circle")
      .attr("r", (d) => (d.isCenter ? 26 : 17))
      .attr("fill", (d) => `${d.color}20`)
      .attr("stroke", (d) => d.color)
      .attr("stroke-width", (d) => (d.isCenter ? 2.5 : 1.5));

    nodeEls
      .append("text")
      .text((d) => (d.label.length > 6 ? d.label.slice(0, 5) + "…" : d.label))
      .attr("text-anchor", "middle")
      .attr("dominant-baseline", "central")
      .attr("font-size", (d) => (d.isCenter ? "11px" : "10px"))
      .attr("font-weight", (d) => (d.isCenter ? "500" : "400"))
      .attr("fill", (d) => d.color)
      .attr("pointer-events", "none");

    // Radial layout: fix positions
    if (layout === "radial") {
      const center = nodes.find((n) => n.isCenter);
      const rest = nodes.filter((n) => !n.isCenter);
      const r = Math.min(W, H) * 0.32;
      if (center) {
        center.fx = W / 2;
        center.fy = H / 2;
      }
      rest.forEach((n, i) => {
        const angle = (2 * Math.PI * i) / rest.length - Math.PI / 2;
        n.fx = W / 2 + r * Math.cos(angle);
        n.fy = H / 2 + r * Math.sin(angle);
      });
    }

    const simulation = d3
      .forceSimulation(nodes)
      .force(
        "link",
        d3
          .forceLink<SimNode, SimLink>(simLinks)
          .id((d) => d.id)
          .distance(layout === "radial" ? 90 : 80)
          .strength(0.5)
      )
      .force("charge", d3.forceManyBody().strength(-200))
      .force("center", d3.forceCenter(W / 2, H / 2).strength(0.05))
      .force(
        "collision",
        d3.forceCollide<SimNode>().radius((d) => (d.isCenter ? 32 : 22))
      )
      .velocityDecay(0.4)
      .alphaDecay(0.05)
      .on("tick", () => {
        if (currentId !== renderIdRef.current) return;
        linkEls
          .attr("x1", (d: any) => d.source.x)
          .attr("y1", (d: any) => d.source.y)
          .attr("x2", (d: any) => d.target.x)
          .attr("y2", (d: any) => d.target.y);
        nodeEls.attr("transform", (d) => `translate(${d.x},${d.y})`);
      });

    simulationRef.current = simulation;
    hasRenderedRef.current = true;

    // Click background to reset
    svg.on("click", () => {
      nodeEls
        .select("circle")
        .attr("stroke-width", (d: SimNode) => (d.isCenter ? 2.5 : 1.5))
        .attr("stroke-opacity", 1);
      linkEls.attr("stroke-opacity", 0.5).attr("stroke-width", 1);
    });
  }, [topics, links, layout, centerTopicId]);

  useEffect(() => {
    render();
    let timeout: ReturnType<typeof setTimeout>;
    const resizeObserver = new ResizeObserver(() => {
      clearTimeout(timeout);
      timeout = setTimeout(render, 100);
    });
    if (containerRef.current) resizeObserver.observe(containerRef.current);
    return () => {
      clearTimeout(timeout);
      resizeObserver.disconnect();
      if (simulationRef.current) {
        simulationRef.current.stop();
        simulationRef.current = null;
      }
      hasRenderedRef.current = false;
    };
  }, [render]);

  return (
    <div ref={containerRef} className="w-full h-full">
      <svg ref={svgRef} width="100%" height="100%" />
    </div>
  );
}

function highlightNode(
  d: SimNode,
  nodeEls: d3.Selection<SVGGElement, SimNode, SVGGElement, unknown>,
  linkEls: d3.Selection<SVGLineElement, SimLink, SVGGElement, unknown>
) {
  nodeEls
    .select("circle")
    .attr("stroke-width", (n: SimNode) => (n.id === d.id ? 3.5 : 1))
    .attr("stroke-opacity", (n: SimNode) => (n.id === d.id ? 1 : 0.3));
  linkEls
    .attr("stroke-opacity", (l: any) =>
      l.source.id === d.id || l.target.id === d.id ? 0.9 : 0.1
    )
    .attr("stroke-width", (l: any) =>
      l.source.id === d.id || l.target.id === d.id ? 2 : 1
    );
}

// 自定义比较函数，深度比较关键props
function arePropsEqual(prevProps: KnowledgeGraph2DProps, nextProps: KnowledgeGraph2DProps) {
  // 比较topics数组内容（基于id）
  if (prevProps.topics.length !== nextProps.topics.length) return false;
  for (let i = 0; i < prevProps.topics.length; i++) {
    if (prevProps.topics[i].id !== nextProps.topics[i].id) return false;
  }
  
  // 比较links数组内容（基于source和target）
  if (prevProps.links.length !== nextProps.links.length) return false;
  for (let i = 0; i < prevProps.links.length; i++) {
    if (prevProps.links[i].source !== nextProps.links[i].source || 
        prevProps.links[i].target !== nextProps.links[i].target) {
      return false;
    }
  }
  
  // 比较其他简单属性
  return (
    prevProps.layout === nextProps.layout &&
    prevProps.centerTopicId === nextProps.centerTopicId
  );
}

export default memo(KnowledgeGraph2D, arePropsEqual);