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
  const currentNodesRef = useRef<SimNode[]>([]);
  const currentLinksRef = useRef<SimLink[]>([]);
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
    
    // Full rebuild for every render to ensure correct layout
    svg.selectAll("*").remove();

    if (simulationRef.current) {
      simulationRef.current.stop();
      simulationRef.current = null;
    }

    // 为节点设置合理的初始位置，避免全部从原点开始
    const nodes: SimNode[] = topics.map((t, index) => {
      // 如果是中心节点，放在中心位置
      if (t.id === centerTopicId) {
        return {
          id: t.id,
          label: t.label,
          weight: t.weight,
          color: t.color,
          isCenter: true,
          topic: t,
          x: W / 2,
          y: H / 2
        };
      }
      
      // 其他节点根据索引分布在圆周上（放射状）或随机分布（力导向）
      if (layout === "radial") {
        const angle = (index * 2 * Math.PI) / (topics.length - (centerTopicId ? 1 : 0));
        const radius = Math.min(W, H) * 0.3;
        return {
          id: t.id,
          label: t.label,
          weight: t.weight,
          color: t.color,
          isCenter: false,
          topic: t,
          x: W / 2 + radius * Math.cos(angle),
          y: H / 2 + radius * Math.sin(angle)
        };
      } else {
        // 力导向布局：随机分布在容器内
        return {
          id: t.id,
          label: t.label,
          weight: t.weight,
          color: t.color,
          isCenter: false,
          topic: t,
          x: Math.random() * W,
          y: Math.random() * H
        };
      }
    });

    currentNodesRef.current = nodes;
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const simLinks: SimLink[] = links
      .filter((l) => nodeMap.has(l.source) && nodeMap.has(l.target))
      .map((l) => ({
        source: nodeMap.get(l.source)!,
        target: nodeMap.get(l.target)!,
        weight: l.weight,
      }));
    currentLinksRef.current = simLinks;

    const container = svg.append("g");
    svg.call(
      d3
        .zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.4, 3])
        .on("zoom", (e) => container.attr("transform", e.transform as any))
    );

    // Links
    const linkGroup = container
      .append("g")
      .attr("class", "link-group");
    const linkEls = linkGroup
      .selectAll("line")
      .data(simLinks)
      .join("line")
      .attr("stroke", "hsl(var(--border))")
      .attr("stroke-width", (d: SimLink) => Math.max(1, d.weight * 0.5))
      .attr("stroke-opacity", 0.6);

    // Nodes
    const nodeGroup = container
      .append("g")
      .attr("class", "node-group");
    const nodeEls = nodeGroup
      .selectAll("g")
      .data(nodes)
      .join(
        enter => {
          const g = enter.append("g")
            .attr("opacity", 0);
          
          // Circle
          g.append("circle")
            .attr("r", d => d.isCenter ? 28 : Math.max(12, d.weight * 2))
            .attr("fill", d => d.color)
            .attr("stroke", "hsl(var(--border))")
            .attr("stroke-width", d => d.isCenter ? 2.5 : 1.5)
            .attr("stroke-opacity", 1);
          
          // Label
          g.append("text")
            .attr("text-anchor", "middle")
            .attr("dy", d => d.isCenter ? "32" : "22")
            .attr("font-size", d => d.isCenter ? "12px" : "10px")
            .attr("fill", "hsl(var(--foreground))")
            .attr("pointer-events", "none")
            .text(d => d.label);
          
          // Animate enter
          g.transition()
            .duration(300)
            .attr("opacity", 1)
            .attr("transform", d => `translate(${d.x},${d.y})`);
          
          return g;
        },
        update => update,
        exit => {
          exit.transition()
            .duration(300)
            .attr("opacity", 0)
            .remove();
          return exit;
        }
      )
      .on("click", (_, d) => onTopicClickRef.current?.(d.topic))
      .on("mouseover", (event, d) => onTopicHoverRef.current?.(d.topic, event))
      .on("mouseout", () => onTopicHoverRef.current?.(null));

    // 根据布局类型调整力导向参数
    let chargeStrength = topics.length > 60 ? -90 : topics.length > 25 ? -180 : -300;
    let linkDistance = 80;
    let collisionRadius = (d: SimNode) => (d.isCenter ? 35 : Math.max(20, d.weight * 2.5));
    
    if (layout === "radial") {
      // 放射状布局：更强的中心引力，更弱的节点斥力
      chargeStrength = -150;
      linkDistance = 100;
    }

    const simulation = d3
      .forceSimulation(nodes)
      .force(
        "link",
        d3
          .forceLink<SimNode, SimLink>(simLinks)
          .id((d) => d.id)
          .distance(linkDistance)
          .strength(layout === "radial" ? 0.9 : 0.7)
      )
      .force("charge", d3.forceManyBody().strength(chargeStrength))
      .force("center", d3.forceCenter(W / 2, H / 2).strength(layout === "radial" ? 0.15 : 0.02))
      .force(
        "collision",
        d3.forceCollide<SimNode>().radius(collisionRadius)
      )
      // 把孤立节点拉回画布中心，避免被斥力推出视野
      .force("x", d3.forceX<SimNode>(W / 2).strength(0.1))
      .force("y", d3.forceY<SimNode>(H / 2).strength(0.1));

    // 为放射状布局添加径向约束力
    if (layout === "radial") {
      const radialForce = (alpha: number) => {
        const radius = Math.min(W, H) * 0.35;
        nodes.forEach((d) => {
          if (!d.isCenter) {
            const dx = d.x! - W / 2;
            const dy = d.y! - H / 2;
            const currentRadius = Math.sqrt(dx * dx + dy * dy);
            if (currentRadius > 0) {
              const scale = alpha * 0.1 * (radius - currentRadius) / currentRadius;
              d.vx! += dx * scale;
              d.vy! += dy * scale;
            }
          }
        });
      };
      simulation.force("radial", radialForce);
    }

    simulation
      .velocityDecay(0.3)
      .alphaDecay(0.02)
      .on("tick", () => {
        if (currentId !== renderIdRef.current) return;
        nodes.forEach((d) => {
          d.x = Math.max(20, Math.min(W - 20, d.x!));
          d.y = Math.max(20, Math.min(H - 20, d.y!));
        });
        linkEls
          .attr("x1", (d: any) => d.source.x)
          .attr("y1", (d: any) => d.source.y)
          .attr("x2", (d: any) => d.target.x)
          .attr("y2", (d: any) => d.target.y);
        nodeEls.attr("transform", (d) => `translate(${d.x},${d.y})`);
      })
      .on("end", () => {
        // 模拟结束时确保所有节点都在可视范围内
        nodeEls.each((d: SimNode) => {
          if (d.x! < 20) d.x = 20;
          if (d.x! > W - 20) d.x = W - 20;
          if (d.y! < 20) d.y = 20;
          if (d.y! > H - 20) d.y = H - 20;
        });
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

  // Initial render and re-render on props change
  const renderRef = useRef(render);
  renderRef.current = render;
  useEffect(() => {
    render();
  }, [render]);

  // Handle container resize
  useEffect(() => {
    if (!containerRef.current) return;
    
    let lastW = 0, lastH = 0;
    const resizeObserver = new ResizeObserver(() => {
      const el = containerRef.current;
      if (!el) return;
      if (Math.abs(el.clientWidth - lastW) < 2 && Math.abs(el.clientHeight - lastH) < 2) return;
      lastW = el.clientWidth; lastH = el.clientHeight;
      renderRef.current();
    });
    
    resizeObserver.observe(containerRef.current);
    
    return () => {
      resizeObserver.disconnect();
      simulationRef.current?.stop();
    };
  }, []);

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
  // 比较topics数组内容（基于id和关键属性）
  if (prevProps.topics.length !== nextProps.topics.length) return false;
  for (let i = 0; i < prevProps.topics.length; i++) {
    const prevTopic = prevProps.topics[i];
    const nextTopic = nextProps.topics[i];
    if (prevTopic.id !== nextTopic.id || 
        prevTopic.label !== nextTopic.label || 
        prevTopic.weight !== nextTopic.weight ||
        prevTopic.color !== nextTopic.color) {
      return false;
    }
  }
  
  // 比较links数组内容
  if (prevProps.links.length !== nextProps.links.length) return false;
  for (let i = 0; i < prevProps.links.length; i++) {
    const prevLink = prevProps.links[i];
    const nextLink = nextProps.links[i];
    if (prevLink.source !== nextLink.source || 
        prevLink.target !== nextLink.target || 
        prevLink.weight !== nextLink.weight) {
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