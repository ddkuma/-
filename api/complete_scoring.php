<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    echo json_encode(['success' => false, 'message' => '仅支持POST请求']);
    exit;
}

require_once '../config/database.php';

$database = new Database();
$conn = $database->getConnection();

try {
    $input = json_decode(file_get_contents('php://input'), true);
    
    // 检查是否是清屏请求
    if (isset($input['action']) && $input['action'] === 'clear') {
        // 清屏功能：将所有scoring状态的选手重置为waiting
        $query = "UPDATE competitors SET status = 'waiting' WHERE status = 'scoring'";
        
        if ($conn->query($query)) {
            $affectedRows = $conn->affected_rows;
            echo json_encode([
                'success' => true, 
                'message' => "清屏成功，已重置 {$affectedRows} 个选手状态",
                'cleared_count' => $affectedRows
            ]);
        } else {
            echo json_encode(['success' => false, 'message' => '清屏失败']);
        }
        exit;
    }
    
    // 处理评分完成请求
    if (!isset($input['competitor_number']) && !isset($input['competitor_id'])) {
        echo json_encode(['success' => false, 'message' => '请提供选手编号或ID，或使用clear参数进行清屏']);
        exit;
    }
    
    $competitorId = null;
    
    if (isset($input['competitor_id'])) {
        $competitorId = intval($input['competitor_id']);
    } else {
        $competitorNumber = $input['competitor_number'];
        $query = "SELECT id FROM competitors WHERE competitor_number = ?";
        $stmt = $conn->prepare($query);
        $stmt->bind_param("s", $competitorNumber);
        $stmt->execute();
        $result = $stmt->get_result();
        
        if ($row = $result->fetch_assoc()) {
            $competitorId = $row['id'];
        } else {
            echo json_encode(['success' => false, 'message' => '找不到指定的选手']);
            exit;
        }
    }
    
    // 更新选手状态为完成
    $query = "UPDATE competitors SET status = 'completed' WHERE id = ?";
    $stmt = $conn->prepare($query);
    $stmt->bind_param("i", $competitorId);
    
    if ($stmt->execute()) {
        echo json_encode([
            'success' => true, 
            'message' => '选手评分已完成',
            'competitor_id' => $competitorId
        ]);
    } else {
        echo json_encode(['success' => false, 'message' => '更新选手状态失败']);
    }
    
} catch (Exception $e) {
    echo json_encode(['success' => false, 'message' => '服务器错误: ' . $e->getMessage()]);
}
?>