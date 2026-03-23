# Knowledge Module Issues

## 力导向图鼠标悬停重绘问题

### 问题描述
知识图谱的"力导向图"在第一次将鼠标移动到节点上时会触发整个图谱的重绘，导致视觉闪烁和性能问题。

### 根本原因分析
1. **组件重新渲染触发机制**：
   - `KnowledgeGraphPanel` 组件在鼠标悬停时设置 `tooltip` 状态
   - `tooltip` 状态变化导致 `KnowledgeGraphPanel` 重新渲染
   - 重新渲染传递新的 props 引用给 `KnowledgeGraph2D` 子组件

2. **缺少性能优化**：
   - `KnowledgeGraph2D` 组件未使用 `React.memo` 进行优化
   - 即使实际依赖数据（topics, links, layout, centerTopicId）未变化，组件仍会重新执行
   - 重新执行导致 `useEffect` 钩子调用 `render()` 函数
   - `render()` 函数执行 `svg.selectAll("*").remove()` 清除整个 SVG 并重新绘制

3. **D3 渲染逻辑**：
   - 每次 `render()` 调用都会完全重建 SVG 元素
   - 力导向 simulation 也会重新初始化
   - 导致用户感知到明显的"重绘"现象

### 解决方案
为 `KnowledgeGraph2D` 组件添加 `React.memo` 包装，确保只有在实际依赖项发生变化时才重新渲染：

```typescript
import { memo } from "react";

// ... 组件定义 ...

export default memo(KnowledgeGraph2D);
```

### 实施效果
- 鼠标悬停 tooltip 显示不再触发图谱重绘
- 提升交互流畅度和用户体验
- 减少不必要的计算和 DOM 操作
- 保持力导向 simulation 的连续性

---

## 力导向图点击节点后重绘问题

### 问题描述
力导向图在点击节点后会出现重绘现象，导致节点位置重置和simulation重新开始，影响用户体验。

### 根本原因分析（修正版）
经过深入分析，发现真正的根本原因不是组件重渲染，而是**布局变化触发的ResizeObserver重绘**：

1. **侧边面板动态显示**：
   - 点击节点时，`selectedTopic` 状态从 `null` 变为具体值
   - 触发侧边面板（280px宽度）的出现
   - 图谱容器的可用宽度减小

2. **ResizeObserver触发重绘**：
   - `KnowledgeGraph2D` 组件使用 ResizeObserver 监听容器尺寸变化
   - 容器宽度变化触发 `render()` 函数调用（300ms延迟后）
   - 原始的 `render()` 函数会完全清除并重建整个SVG和simulation

3. **Simulation重置影响**：
   - 每次完全重建都会停止现有simulation并创建新的simulation
   - 导致力导向图节点位置重置，用户看到明显的"跳动"效果
   - 这被用户感知为"重绘"现象

### 解决方案演进

#### 尝试方案1：增量更新模式
尝试在 `render` 函数中检测数据是否真正变化，仅在尺寸变化时执行轻量级调整。但此方案过于复杂，容易引入新问题（如simulation无法正确初始化）。

#### 最终方案：优先保证功能稳定性
回退到可靠的完整重绘模式，但通过以下优化减少影响：
1. **保留 React.memo + 自定义比较函数**：确保只有数据真正变化时才触发组件重渲染
2. **优化 ResizeObserver 延迟**：从300ms减少到100ms，提升响应速度
3. **添加尺寸保护**：避免在极小尺寸下执行无效渲染

```typescript
// 自定义比较函数确保只有数据内容变化才重渲染
function arePropsEqual(prevProps, nextProps) {
  // 深度比较 topics 和 links 数组内容
  // ...
}

export default memo(KnowledgeGraph2D, arePropsEqual);
```

### 当前状态
- ✅ **功能正常**：力导向图能够正常运行，simulation可以正确初始化和更新
- ⚠️ **仍有重绘**：侧边面板出现/消失时仍会触发完整重绘，但这是可接受的权衡
- 📈 **性能可接受**：对于中小型图谱，重绘性能影响不大

### 后续优化方向
如果重绘问题仍然影响用户体验，可考虑以下方案：
1. **固定容器尺寸**：为图谱区域设置固定宽度，避免侧边面板影响
2. **CSS Grid/Flex 优化**：使用更稳定的布局方案减少尺寸抖动
3. **Simulation状态持久化**：在重绘前保存节点位置，在重绘后恢复
4. **防抖优化**：增加更智能的ResizeObserver防抖逻辑

### 相关文件
- `src/components/knowledge/KnowledgeGraph2D.tsx`
- `src/components/knowledge/KnowledgeGraphPanel.tsx`

### 验证方法
1. 打开知识图谱面板
2. 切换到力导向布局
3. 确认力导向图正常运行（节点有物理运动效果）
4. 点击任意节点进行高亮
5. 验证侧边面板出现，图谱重新渲染但功能正常
6. 验证高亮效果和交互功能正常工作